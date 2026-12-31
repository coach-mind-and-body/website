import Foundation
import HealthKit
import WatchConnectivity
import WatchKit

@MainActor
final class WatchWorkoutManager: NSObject, ObservableObject {
    static let shared = WatchWorkoutManager()

    @Published var phase: LiveWorkoutPhase = .idle
    @Published var elapsedSeconds = 0
    @Published var heartRate: Double?
    @Published var activeCalories: Double = 0
    @Published var effort: EffortZone?
    @Published var statusMessage: String?

    private let store = HKHealthStore()
    private var session: HKWorkoutSession?
    private var builder: HKLiveWorkoutBuilder?
    private var startedAt: Date?
    private var pausedAccumulated: TimeInterval = 0
    private var pauseBegan: Date?
    private var tick: Timer?
    private var birth: DateComponents?
    /// False until a mirrored send succeeds. Later ticks keep retrying the mirror.
    private var mirrorHealthy = false
    private var remirrorInFlight = false
    private var lastMirrorAttemptAt: Date?
    private var lastConnectivitySendAt: Date?
    private var packetSequence = 0
    private var recoveryInFlight = false

    var elapsedLabel: String { LiveWorkoutLogic.formatElapsed(elapsedSeconds) }

    /// Tick and live stats only while a workout session is actually in progress.
    private var isWorkoutActive: Bool {
        guard session != nil else { return false }
        switch phase {
        case .starting, .running, .paused, .ending, .disconnected, .recovering:
            return true
        case .idle, .ended:
            return false
        }
    }

    func prepare() {
        activateConnectivity()
        recoverIfNeeded()
        Task { await requestAccess() }
    }

    func handle(_ configuration: HKWorkoutConfiguration) {
        Task { await start(configuration: configuration) }
    }

    /// Start a workout on Watch without waiting for the iPhone.
    func startFromWatch() {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .functionalStrengthTraining
        configuration.locationType = .indoor
        Task { await start(configuration: configuration) }
    }

    func requestAccess() async {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        var read: Set<HKObjectType> = [HKObjectType.workoutType()]
        if let hr = HKObjectType.quantityType(forIdentifier: .heartRate) { read.insert(hr) }
        if let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) { read.insert(energy) }
        if let dob = HKObjectType.characteristicType(forIdentifier: .dateOfBirth) { read.insert(dob) }
        var share: Set<HKSampleType> = [HKObjectType.workoutType()]
        if let hr = HKObjectType.quantityType(forIdentifier: .heartRate) { share.insert(hr) }
        if let energy = HKObjectType.quantityType(forIdentifier: .activeEnergyBurned) { share.insert(energy) }
        do {
            try await store.requestAuthorization(toShare: share, read: read)
            birth = try? store.dateOfBirthComponents()
        } catch {
            statusMessage = "Allow Health on Watch to show heart rate."
        }
    }

    func start(configuration: HKWorkoutConfiguration) async {
        if session != nil, phase == .running || phase == .paused || phase == .starting {
            await remirror()
            return
        }
        phase = LiveWorkoutLogic.reduce(phase, event: .start)
        statusMessage = nil
        await requestAccess()
        do {
            let session = try HKWorkoutSession(healthStore: store, configuration: configuration)
            let builder = session.associatedWorkoutBuilder()
            let source = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: configuration)
            builder.dataSource = source
            session.delegate = self
            builder.delegate = self
            self.session = session
            self.builder = builder
            let start = Date()
            startedAt = start
            pausedAccumulated = 0
            pauseBegan = nil
            packetSequence = 0
            mirrorHealthy = false
            lastConnectivitySendAt = nil
            lastMirrorAttemptAt = Date()
            do {
                try await session.startMirroringToCompanionDevice()
            } catch {
                mirrorHealthy = false
            }
            session.startActivity(with: start)
            try await builder.beginCollection(at: start)
            phase = .running
            startTicking()
            sendStats()
        } catch {
            stopTicking()
            self.session?.end()
            self.session = nil
            self.builder = nil
            startedAt = nil
            statusMessage = "Could not start the Watch workout."
            phase = .idle
        }
    }

    func pause() {
        guard phase != .paused else {
            sendStats()
            return
        }
        session?.pause()
        pauseBegan = Date()
        phase = LiveWorkoutLogic.reduce(phase, event: .pause)
        sendStats(forceCompanion: true)
    }

    func resume() {
        guard phase == .paused else {
            sendStats()
            return
        }
        if let pauseBegan {
            pausedAccumulated += Date().timeIntervalSince(pauseBegan)
        }
        pauseBegan = nil
        session?.resume()
        phase = LiveWorkoutLogic.reduce(phase, event: .resume)
        sendStats(forceCompanion: true)
    }

    func end() {
        phase = LiveWorkoutLogic.reduce(phase, event: .end)
        session?.stopActivity(with: Date())
        sendStats(forceCompanion: true)
    }

    private func remirror() async {
        guard let session else { return }
        lastMirrorAttemptAt = Date()
        do {
            try await session.startMirroringToCompanionDevice()
        } catch {
            mirrorHealthy = false
        }
        sendStats(forceCompanion: true)
    }

    private func recoverIfNeeded() {
        guard session == nil, !recoveryInFlight else { return }
        recoveryInFlight = true
        Task { @MainActor in
            defer { self.recoveryInFlight = false }
            await self.recoverActiveSession()
        }
    }

    private func recoverActiveSession() async {
        do {
            guard let recovered = try await store.recoverActiveWorkoutSession() else {
                return
            }
            switch recovered.state {
            case .ended, .stopped, .notStarted:
                abandonBrokenRecovery(ending: recovered)
                return
            case .running, .paused, .prepared:
                break
            @unknown default:
                abandonBrokenRecovery(ending: recovered)
                return
            }

            phase = LiveWorkoutLogic.reduce(phase, event: .recover)
            recovered.delegate = self
            let builder = recovered.associatedWorkoutBuilder()
            builder.delegate = self
            session = recovered
            self.builder = builder
            startedAt = recovered.startDate ?? Date()
            mirrorHealthy = false
            lastMirrorAttemptAt = Date()
            do {
                try await recovered.startMirroringToCompanionDevice()
            } catch {
                mirrorHealthy = false
            }

            switch recovered.state {
            case .paused:
                phase = .paused
            case .running, .prepared:
                phase = .running
            case .ended, .stopped, .notStarted:
                abandonBrokenRecovery(ending: recovered)
                return
            @unknown default:
                abandonBrokenRecovery(ending: recovered)
                return
            }
            startTicking()
            sendStats()
        } catch {
            abandonBrokenRecovery(ending: nil)
        }
    }

    /// Drop a leftover or failed recovery so launch lands on the idle Start screen.
    private func abandonBrokenRecovery(ending recovered: HKWorkoutSession?) {
        stopTicking()
        recovered?.end()
        session = nil
        builder = nil
        startedAt = nil
        pausedAccumulated = 0
        pauseBegan = nil
        elapsedSeconds = 0
        heartRate = nil
        activeCalories = 0
        effort = nil
        mirrorHealthy = false
        remirrorInFlight = false
        phase = .idle
    }

    private func finishSaving() async {
        stopTicking()
        let end = Date()
        session?.end()
        do {
            try await builder?.endCollection(at: end)
            _ = try await builder?.finishWorkout()
            phase = LiveWorkoutLogic.reduce(phase, event: .saved)
            sendStats(saved: true, forceCompanion: true)
        } catch {
            statusMessage = "Watch could not save this workout to Health."
            phase = .ended
            sendStats(saved: false, forceCompanion: true)
        }
        session = nil
        builder = nil
    }

    private func startTicking() {
        stopTicking()
        guard isWorkoutActive else { return }
        tick = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self else { return }
                guard self.isWorkoutActive else {
                    self.stopTicking()
                    return
                }
                self.refreshElapsed()
                self.sendStats()
            }
        }
    }

    private func stopTicking() {
        tick?.invalidate()
        tick = nil
    }

    private func refreshElapsed() {
        guard let startedAt else { return }
        elapsedSeconds = LiveWorkoutLogic.elapsedSeconds(
            startedAt: startedAt,
            pausedAccumulated: pausedAccumulated,
            pauseBegan: pauseBegan
        )
        effort = LiveWorkoutLogic.effortZone(heartRate: heartRate, birth: birth)
    }

    private func sendStats(saved: Bool = false, forceCompanion: Bool = false) {
        refreshElapsed()
        packetSequence += 1
        let packet = LiveWorkoutPacket(
            elapsedSeconds: elapsedSeconds,
            heartRate: heartRate,
            activeCalories: activeCalories,
            phase: phase,
            savedToHealth: saved || phase == .ended,
            command: nil,
            sequence: packetSequence,
            sentAt: Date().timeIntervalSince1970
        )
        guard let data = packet.encode() else { return }
        if let session {
            session.sendToRemoteWorkoutSession(data: data) { [weak self] success, _ in
                Task { @MainActor in
                    guard let self else { return }
                    if success {
                        self.mirrorHealthy = true
                        if self.statusMessage == "iPhone is out of range. Stats stay on Watch." {
                            self.statusMessage = nil
                        }
                    } else {
                        self.mirrorHealthy = false
                        self.sendViaConnectivity(data, force: true)
                        self.retryMirroringIfNeeded()
                    }
                }
            }
        } else {
            mirrorHealthy = false
        }
        // Keep WatchConnectivity as a second path so a late attach still gets stats.
        sendViaConnectivity(data, force: forceCompanion || saved)
        if !mirrorHealthy || session == nil {
            retryMirroringIfNeeded()
        }
    }

    private func retryMirroringIfNeeded() {
        guard let session, !mirrorHealthy, !remirrorInFlight else { return }
        let now = Date()
        guard LiveWorkoutLogic.shouldRetryMirroring(now: now, lastAttemptAt: lastMirrorAttemptAt) else { return }
        remirrorInFlight = true
        lastMirrorAttemptAt = now
        Task { @MainActor in
            do {
                try await session.startMirroringToCompanionDevice()
            } catch {
                self.mirrorHealthy = false
            }
            self.remirrorInFlight = false
        }
    }

    private func activateConnectivity() {
        guard WCSession.isSupported() else { return }
        let connectivity = WCSession.default
        if connectivity.delegate == nil {
            connectivity.delegate = self
        }
        if connectivity.activationState == .notActivated {
            connectivity.activate()
        }
    }

    private func sendViaConnectivity(_ data: Data, force: Bool) {
        activateConnectivity()
        guard WCSession.isSupported() else { return }
        let now = Date()
        guard LiveWorkoutLogic.shouldSendCompanionPacket(
            now: now,
            lastSentAt: lastConnectivitySendAt,
            force: force
        ) else { return }
        let connectivity = WCSession.default
        guard connectivity.activationState == .activated else { return }
        lastConnectivitySendAt = now
        let payload = [LiveWorkoutLogic.companionPacketKey: data]
        if connectivity.isReachable {
            connectivity.sendMessage(payload, replyHandler: nil) { _ in
                try? connectivity.updateApplicationContext(payload)
            }
        } else {
            try? connectivity.updateApplicationContext(payload)
        }
    }

    private func applyRemoteCommand(_ command: String) {
        switch command {
        case "pause": pause()
        case "resume": resume()
        case "end": end()
        default: break
        }
    }

    private func handleCompanionPayload(_ payload: [String: Any]) {
        guard let data = payload[LiveWorkoutLogic.companionPacketKey] as? Data,
              let packet = LiveWorkoutPacket.decode(data),
              let command = packet.command
        else { return }
        applyRemoteCommand(command)
    }
}

extension WatchWorkoutManager: HKWorkoutSessionDelegate {
    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didChangeTo toState: HKWorkoutSessionState,
        from fromState: HKWorkoutSessionState,
        date: Date
    ) {
        Task { @MainActor in
            switch toState {
            case .running:
                self.phase = .running
            case .paused:
                self.phase = .paused
            case .stopped:
                await self.finishSaving()
            case .ended:
                if self.phase != .ended {
                    self.phase = .ended
                }
            default:
                break
            }
            self.sendStats()
        }
    }

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: Error) {
        Task { @MainActor in
            self.statusMessage = "Watch workout hit a problem."
        }
    }

    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didReceiveDataFromRemoteWorkoutSession data: [Data]
    ) {
        Task { @MainActor in
            for item in data {
                if let packet = LiveWorkoutPacket.decode(item), let command = packet.command {
                    self.applyRemoteCommand(command)
                }
            }
        }
    }

    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didDisconnectFromRemoteDeviceWithError error: Error?
    ) {
        Task { @MainActor in
            // Keep collecting on Watch while the phone is out of range.
            self.mirrorHealthy = false
            self.statusMessage = "iPhone is out of range. Stats stay on Watch."
            self.sendStats(forceCompanion: true)
            self.retryMirroringIfNeeded()
        }
    }
}

extension WatchWorkoutManager: WCSessionDelegate {
    nonisolated func session(
        _ session: WCSession,
        activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {}

    nonisolated func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        Task { @MainActor in
            self.handleCompanionPayload(message)
        }
    }

    nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        Task { @MainActor in
            self.handleCompanionPayload(applicationContext)
        }
    }
}

extension WatchWorkoutManager: HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(
        _ workoutBuilder: HKLiveWorkoutBuilder,
        didCollectDataOf collectedTypes: Set<HKSampleType>
    ) {
        Task { @MainActor in
            if let hrType = HKQuantityType.quantityType(forIdentifier: .heartRate),
               collectedTypes.contains(hrType),
               let stats = workoutBuilder.statistics(for: hrType),
               let qty = stats.mostRecentQuantity() {
                self.heartRate = qty.doubleValue(for: HKUnit.count().unitDivided(by: .minute()))
            }
            if let energyType = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned),
               collectedTypes.contains(energyType),
               let stats = workoutBuilder.statistics(for: energyType),
               let qty = stats.sumQuantity() {
                self.activeCalories = qty.doubleValue(for: .kilocalorie())
            }
            self.effort = LiveWorkoutLogic.effortZone(heartRate: self.heartRate, birth: self.birth)
            self.sendStats()
        }
    }
}
