import Combine
import Foundation
import HealthKit

/// Receives mirrored Watch stats. Heart rate and calories never leave the device.
@MainActor
final class LiveWorkoutController: NSObject, ObservableObject, WorkoutStatsProviding {
    static let shared = LiveWorkoutController()

    @Published private(set) var stats = LiveWorkoutStats.empty
    @Published private(set) var lastError: String?
    @Published var useAppleWatch = false

    private let store = HKHealthStore()
    private var session: HKWorkoutSession?
    private var birth: DateComponents?
    private var startedAt: Date?
    private var localTick: Timer?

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
    }

    func prepareMirroring() {
        store.workoutSessionMirroringStartHandler = { [weak self] mirrored in
            Task { @MainActor in
                self?.attach(mirrored)
            }
        }
        refreshBirthDate()
    }

    func refreshBirthDate() {
        birth = try? store.dateOfBirthComponents()
        stats.effort = LiveWorkoutLogic.effortZone(heartRate: stats.heartRate, birth: birth)
    }

    func startFromPhone(activityName: String) async {
        lastError = nil
        UserDefaults.standard.set(false, forKey: LiveWorkoutLogic.savedByWatchKey)
        stats = LiveWorkoutStats.empty
        stats.phase = LiveWorkoutLogic.reduce(.idle, event: .start)
        startedAt = Date()
        refreshBirthDate()
        startLocalTick()

        let configuration = HKWorkoutConfiguration()
        configuration.activityType = activityType(for: activityName)
        configuration.locationType = .indoor
        do {
            try await store.startWatchApp(toHandle: configuration)
        } catch {
            lastError = "Could not start Apple Watch. Keep it nearby and unlocked."
            stats.phase = .idle
            stopLocalTick()
        }
    }

    func pauseFromPhone() {
        sendCommand("pause")
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .pause)
    }

    func resumeFromPhone() {
        sendCommand("resume")
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .resume)
    }

    func endFromPhone() {
        sendCommand("end")
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .end)
    }

    func resetAfterLog() {
        stats.phase = LiveWorkoutLogic.reduce(stats.phase, event: .reset)
        if stats.phase == .idle {
            stats = .empty
        }
        stopLocalTick()
        session = nil
    }

    private func attach(_ mirrored: HKWorkoutSession) {
        session = mirrored
        mirrored.delegate = self
        stats.phase = LiveWorkoutLogic.reduce(
            stats.phase == .idle ? .recovering : stats.phase,
            event: stats.phase == .disconnected ? .reconnect : .mirrored
        )
        if stats.phase == .recovering {
            stats.phase = .running
        }
        refreshBirthDate()
        startLocalTick()
    }

    private func apply(_ packet: LiveWorkoutPacket) {
        stats.elapsedSeconds = packet.elapsedSeconds
        stats.heartRate = packet.heartRate
        stats.activeCalories = packet.activeCalories
        stats.phase = packet.phase
        stats.savedToHealth = packet.savedToHealth
        stats.effort = LiveWorkoutLogic.effortZone(heartRate: packet.heartRate, birth: birth)
        if packet.savedToHealth {
            UserDefaults.standard.set(true, forKey: LiveWorkoutLogic.savedByWatchKey)
            stopLocalTick()
        }
        if let data = try? JSONEncoder().encode(packet) {
            UserDefaults.standard.set(data, forKey: LiveWorkoutLogic.lastPacketKey)
        }
    }

    private func restoreLastPacket() {
        guard let data = UserDefaults.standard.data(forKey: LiveWorkoutLogic.lastPacketKey),
              let packet = LiveWorkoutPacket.decode(data),
              packet.phase != .ended, packet.phase != .idle
        else { return }
        apply(packet)
        stats.phase = LiveWorkoutLogic.reduce(packet.phase, event: .recover)
        useAppleWatch = true
    }

    private func sendCommand(_ command: String) {
        let packet = LiveWorkoutPacket(
            elapsedSeconds: stats.elapsedSeconds,
            heartRate: stats.heartRate,
            activeCalories: stats.activeCalories,
            phase: stats.phase,
            savedToHealth: stats.savedToHealth,
            command: command
        )
        guard let data = packet.encode(), let session else { return }
        session.sendToRemoteWorkoutSession(data: data) { _, _ in }
    }

    private func startLocalTick() {
        localTick?.invalidate()
        localTick = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.stats.phase == .running || self.stats.phase == .starting else { return }
                if self.session == nil, let startedAt = self.startedAt {
                    self.stats.elapsedSeconds = max(self.stats.elapsedSeconds, Int(Date().timeIntervalSince(startedAt)))
                }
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
                self.stats.phase = .running
            case .paused:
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
            self.lastError = "Watch workout connection failed."
        }
    }

    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didReceiveDataFromRemoteWorkoutSession data: [Data]
    ) {
        Task { @MainActor in
            for item in data {
                if let packet = LiveWorkoutPacket.decode(item) {
                    self.apply(packet)
                }
            }
        }
    }

    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession,
        didDisconnectFromRemoteDeviceWithError error: Error?
    ) {
        Task { @MainActor in
            self.stats.phase = LiveWorkoutLogic.reduce(self.stats.phase, event: .disconnect)
            self.lastError = "Apple Watch is out of range. It keeps recording until you come back."
        }
    }
}
