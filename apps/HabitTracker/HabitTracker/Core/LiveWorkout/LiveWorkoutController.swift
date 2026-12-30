import Combine
import Foundation
import HealthKit
import WatchConnectivity

/// Receives mirrored Watch stats. Heart rate and calories stay off the server.
@MainActor
final class LiveWorkoutController: NSObject, ObservableObject, WorkoutStatsProviding {
    static let shared = LiveWorkoutController()

    @Published private(set) var stats = LiveWorkoutStats.empty
    @Published private(set) var lastError: String?
    /// Quiet note for the stats row. Never a blocking error banner.
    @Published private(set) var watchNote: String?
    @Published var useAppleWatch = LiveWorkoutLogic.liveWatchStatsEnabled()

    private let store = HKHealthStore()
    private var session: HKWorkoutSession?
    private var birth: DateComponents?
    private var startedAt: Date?
    private var pausedAccumulated: TimeInterval = 0
    private var pauseBegan: Date?
    private var localTick: Timer?
    private var lastAppliedSequence: Int?
    private var lastAppliedSentAt: TimeInterval?

    var heartRate: Double? { stats.heartRate }
    var activeCalories: Double { stats.activeCalories }
    var elapsedSeconds: Int { stats.elapsedSeconds }
    var effort: EffortZone? { stats.effort }
    var phase: LiveWorkoutPhase { stats.phase }
    var savedByWatch: Bool { stats.savedToHealth || UserDefaults.standard.bool(forKey: LiveWorkoutLogic.savedByWatchKey) }
    var statsAreActive: Bool {
        switch stats.phase {
        case .starting, .running, .paused, .disconnected, .recovering, .ending:
            return useAppleWatch || session != nil
        default:
            return false
        }
    }

    override init() {
        super.init()
        restoreLastPacket()
        store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
            Task { @MainActor in
                self?.attach(mirrored)
            }
        }
        activateWatchSession()
    }

    func prepareMirroring() {
        store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
            Task { @MainActor in
                self?.attach(mirrored)
            }
        }
        activateWatchSession()
        refreshBirthDate()
        useAppleWatch = LiveWorkoutLogic.liveWatchStatsEnabled()
        if statsAreActive, useAppleWatch {
            WatchStatsRelay.shared.start()
            WatchStatsRelay.shared.publish(stats)
        }
    }

    func applyLiveWatchSetting(_ enabled: Bool) {
        LiveWorkoutLogic.setLiveWatchStatsEnabled(enabled)
        useAppleWatch = enabled
        if !enabled {
            watchNote = nil
            WatchStatsRelay.shared.stop()
        } else if statsAreActive {
            WatchStatsRelay.shared.start()
            WatchStatsRelay.shared.publish(stats)
        }
    }

    var isWatchPaired: Bool {
        guard WCSession.isSupported() else { return false }
        let session = WCSession.default
        if session.activationState == .activated {
            return session.isPaired
        }
        return false
    }

    /// True when we do not yet know pairing, so a start attempt is still worth trying.
    var watchPairingUnknown: Bool {
        guard WCSession.isSupported() else { return false }
        return WCSession.default.activationState != .activated
    }

    var shouldAttemptWatch: Bool {
        LiveWorkoutLogic.shouldAttemptWatchStart(
            settingOn: LiveWorkoutLogic.liveWatchStatsEnabled(),
            watchPaired: isWatchPaired || watchPairingUnknown
        )
    }

    private func activateWatchSession() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        if session.delegate == nil {
            session.delegate = WatchSessionBridge.shared
        }
        if session.activationState == .notActivated {
            session.activate()
        }
    }

    /// Workout mirroring and `startWatchApp` need HealthKit share/read for workouts.
    private func requestMirroringAuthorization() async {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        var read: Set<HKObjectType> = [HKObjectType.workoutType()]
        if let hr = HKObjectType.quantityType(forIdentifier: .heartRate) { read.insert(hr) }
        if let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) { read.insert(energy) }
        if let dob = HKObjectType.characteristicType(forIdentifier: .dateOfBirth) { read.insert(dob) }
        let share: Set<HKSampleType> = [HKObjectType.workoutType()]
        try? await store.requestAuthorization(toShare: share, read: read)
        refreshBirthDate()
    }

    func refreshBirthDate() {
        birth = try? store.dateOfBirthComponents()
        stats.effort = LiveWorkoutLogic.effortZone(heartRate: stats.heartRate, birth: birth)
    }

    func startFromPhone(activityName: String) async {
        lastError = nil
        watchNote = nil
        let settingOn = LiveWorkoutLogic.liveWatchStatsEnabled()
        useAppleWatch = settingOn
        let paired = isWatchPaired
        let attempt = LiveWorkoutLogic.shouldAttemptWatchStart(
            settingOn: settingOn,
            watchPaired: paired || watchPairingUnknown
        )
        guard attempt else {
            watchNote = nil
            return
        }

        UserDefaults.standard.set(false, forKey: LiveWorkoutLogic.savedByWatchKey)
        stats = LiveWorkoutStats.empty
        stats.phase = LiveWorkoutLogic.reduce(.idle, event: .start)
        startedAt = Date()
        pausedAccumulated = 0
        pauseBegan = nil
        lastAppliedSequence = nil
        lastAppliedSentAt = nil
        refreshBirthDate()
        startLocalTick()
        WatchStatsRelay.shared.start()
        WatchStatsRelay.shared.publish(stats)

        await requestMirroringAuthorization()

        let configuration = HKWorkoutConfiguration()
        configuration.activityType = activityType(for: activityName)
        configuration.locationType = .indoor
        do {
            try await store.startWatchApp(toHandle: configuration)
        } catch {
            fallBackToPhone(watchPaired: isWatchPaired)
        }
    }

    /// Keep the phone workout going. No error banner.
    func fallBackToPhone(watchPaired: Bool) {
        lastError = nil
        watchNote = LiveWorkoutLogic.watchFallbackNote(watchPaired: watchPaired, watchStarted: false)
        stats = .empty
        stopLocalTick()
        session = nil
        startedAt = nil
        pausedAccumulated = 0
        pauseBegan = nil
        lastAppliedSequence = nil
        lastAppliedSentAt = nil
        WatchStatsRelay.shared.stop()
        useAppleWatch = LiveWorkoutLogic.liveWatchStatsEnabled()
    }

    func pauseFromPhone() {
        sendCommand("pause")
        if pauseBegan == nil {
            pauseBegan = Date()
        }
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .pause)
        refreshLocalElapsed()
    }

    func resumeFromPhone() {
        sendCommand("resume")
        if let pauseBegan {
            pausedAccumulated += Date().timeIntervalSince(pauseBegan)
        }
        pauseBegan = nil
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .resume)
        refreshLocalElapsed()
    }

    func endFromPhone() {
        sendCommand("end")
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .end)
        WatchStatsRelay.shared.stop()
    }

    func resetAfterLog() {
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .reset)
        if stats.phase == .idle {
            stats = .empty
        }
        stopLocalTick()
        session = nil
        startedAt = nil
        pausedAccumulated = 0
        pauseBegan = nil
        lastAppliedSequence = nil
        lastAppliedSentAt = nil
        watchNote = nil
        lastError = nil
        WatchStatsRelay.shared.stop()
    }

    private func attach(_ mirrored: HKWorkoutSession) {
        session = mirrored
        mirrored.delegate = self
        watchNote = nil
        lastError = nil
        useAppleWatch = LiveWorkoutLogic.liveWatchStatsEnabled()
        stats.phase = LiveWorkoutLogic.reduce(
            stats.phase == .idle ? .recovering : stats.phase,
            event: stats.phase == .disconnected ? .reconnect : .mirrored
        )
        if stats.phase == .recovering {
            stats.phase = .running
        }
        if startedAt == nil {
            startedAt = Date()
        }
        refreshBirthDate()
        startLocalTick()
        relayIfEnabled()
        Task { await requestMirroringAuthorization() }
    }

    /// WatchConnectivity packets are accepted even when a mirrored session is attached.
    func receiveCompanionPacket(_ data: Data) {
        ingest(data)
    }

    private func ingest(_ data: Data) {
        guard let packet = LiveWorkoutPacket.decode(data) else { return }
        if packet.command != nil { return }
        if packet.phase == .idle { return }
        guard LiveWorkoutLogic.shouldApplyPacket(
            incomingSequence: packet.sequence,
            incomingSentAt: packet.sentAt,
            lastSequence: lastAppliedSequence,
            lastSentAt: lastAppliedSentAt
        ) else { return }
        useAppleWatch = LiveWorkoutLogic.liveWatchStatsEnabled()
        if stats.phase == .idle || stats.phase == .ended {
            refreshBirthDate()
            startLocalTick()
        }
        watchNote = nil
        apply(packet)
        relayIfEnabled()
    }

    private func apply(_ packet: LiveWorkoutPacket) {
        lastAppliedSequence = packet.sequence ?? lastAppliedSequence
        lastAppliedSentAt = packet.sentAt ?? lastAppliedSentAt
        syncPauseState(to: packet.phase)
        stats.heartRate = packet.heartRate
        stats.activeCalories = packet.activeCalories
        stats.phase = packet.phase
        stats.savedToHealth = packet.savedToHealth
        stats.effort = LiveWorkoutLogic.effortZone(heartRate: packet.heartRate, birth: birth)
        stats.elapsedSeconds = packet.elapsedSeconds
        let now = Date()
        startedAt = LiveWorkoutLogic.startedAtAligning(
            elapsedSeconds: packet.elapsedSeconds,
            now: now,
            pausedAccumulated: pausedAccumulated,
            pauseBegan: pauseBegan
        )
        if packet.savedToHealth {
            UserDefaults.standard.set(true, forKey: LiveWorkoutLogic.savedByWatchKey)
            stopLocalTick()
            WatchStatsRelay.shared.stop()
        } else {
            WatchStatsRelay.shared.publish(stats)
        }
        if let data = try? JSONEncoder().encode(packet) {
            UserDefaults.standard.set(data, forKey: LiveWorkoutLogic.lastPacketKey)
        }
    }

    private func syncPauseState(to phase: LiveWorkoutPhase) {
        switch phase {
        case .paused:
            if pauseBegan == nil {
                pauseBegan = Date()
            }
        case .running, .starting, .recovering, .disconnected:
            if let pauseBegan {
                pausedAccumulated += Date().timeIntervalSince(pauseBegan)
                self.pauseBegan = nil
            }
        default:
            break
        }
    }

    private func refreshLocalElapsed() {
        guard let startedAt else { return }
        guard LiveWorkoutLogic.shouldAdvanceLocalElapsed(phase: stats.phase) else { return }
        stats.elapsedSeconds = LiveWorkoutLogic.elapsedSeconds(
            startedAt: startedAt,
            pausedAccumulated: pausedAccumulated,
            pauseBegan: pauseBegan
        )
    }

    private func relayIfEnabled() {
        guard LiveWorkoutLogic.liveWatchStatsEnabled() else {
            WatchStatsRelay.shared.stop()
            return
        }
        switch stats.phase {
        case .starting, .running, .paused, .recovering, .disconnected:
            WatchStatsRelay.shared.start()
            WatchStatsRelay.shared.publish(stats)
        default:
            WatchStatsRelay.shared.stop()
        }
    }

    private func restoreLastPacket() {
        guard let data = UserDefaults.standard.data(forKey: LiveWorkoutLogic.lastPacketKey),
              let packet = LiveWorkoutPacket.decode(data),
              packet.phase != .ended, packet.phase != .idle
        else { return }
        apply(packet)
        stats.phase = LiveWorkoutLogic.reduce(packet.phase, event: .recover)
        useAppleWatch = LiveWorkoutLogic.liveWatchStatsEnabled()
        startLocalTick()
        relayIfEnabled()
    }

    private func sendCommand(_ command: String) {
        let packet = LiveWorkoutPacket(
            elapsedSeconds: stats.elapsedSeconds,
            heartRate: stats.heartRate,
            activeCalories: stats.activeCalories,
            phase: stats.phase,
            savedToHealth: stats.savedToHealth,
            command: command,
            sequence: nil,
            sentAt: Date().timeIntervalSince1970
        )
        guard let data = packet.encode() else { return }
        if let session {
            session.sendToRemoteWorkoutSession(data: data) { _, _ in }
        }
        sendCommandViaConnectivity(data)
    }

    private func sendCommandViaConnectivity(_ data: Data) {
        activateWatchSession()
        guard WCSession.isSupported() else { return }
        let connectivity = WCSession.default
        guard connectivity.activationState == .activated else { return }
        let payload = [LiveWorkoutLogic.companionPacketKey: data]
        if connectivity.isReachable {
            connectivity.sendMessage(payload, replyHandler: nil) { _ in
                try? connectivity.updateApplicationContext(payload)
            }
        } else {
            try? connectivity.updateApplicationContext(payload)
        }
    }

    private func startLocalTick() {
        localTick?.invalidate()
        localTick = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                self.refreshLocalElapsed()
                WatchStatsRelay.shared.publish(self.stats)
            }
        }
    }

    private func stopLocalTick() {
        localTick?.invalidate()
        localTick = nil
    }

    private func activityType(for name: String) -> HKWorkoutActivityType {
        let key = name.lowercased()
        if key.contains("walk") { return .walking }
        if key.contains("run") || key.contains("jog") { return .running }
        if key.contains("strength") || key.contains("lift") { return .traditionalStrengthTraining }
        if key.contains("yoga") || key.contains("stretch") { return .yoga }
        if key.contains("cycle") || key.contains("bike") { return .cycling }
        return .functionalStrengthTraining
    }
}

/// WCSessionDelegate must be an NSObject. Pairing checks stay on the live controller.
private final class WatchSessionBridge: NSObject, WCSessionDelegate {
    static let shared = WatchSessionBridge()

    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {}

    func sessionDidBecomeInactive(_ session: WCSession) {}

    func sessionDidDeactivate(_ session: WCSession) {
        session.activate()
    }

    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        forward(message)
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        forward(applicationContext)
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        forward(userInfo)
    }

    private func forward(_ payload: [String: Any]) {
        guard let data = payload[LiveWorkoutLogic.companionPacketKey] as? Data else { return }
        Task { @MainActor in
            LiveWorkoutController.shared.receiveCompanionPacket(data)
        }
    }
}

extension LiveWorkoutController: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didChangeTo toState: HKWorkoutSessionState,
        from fromState: HKWorkoutSessionState,
        date: Date
    ) {
        Task { @MainActor in
            switch toState {
            case .running:
                self.syncPauseState(to: .running)
                self.stats.phase = .running
            case .paused:
                self.syncPauseState(to: .paused)
                self.stats.phase = .paused
            case .stopped, .ended:
                if self.stats.savedToHealth {
                    self.stats.phase = .ended
                } else {
                    self.stats.phase = LiveWorkoutLogic.reduce(self.stats.phase, event: .end)
                }
            default:
                break
            }
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor in
            self.fallBackToPhone(watchPaired: self.isWatchPaired)
        }
    }

    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didReceiveDataFromRemoteWorkoutSession data: [Data]
    ) {
        Task { @MainActor in
            for item in data {
                self.ingest(item)
            }
        }
    }

    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didDisconnectFromRemoteDeviceWithError error: Error?
    ) {
        Task { @MainActor in
            self.stats.phase = LiveWorkoutLogic.reduce(self.stats.phase, event: .disconnect)
            self.lastError = nil
            self.watchNote = LiveWorkoutLogic.watchNotConnectedNote
        }
    }
}
