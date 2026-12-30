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
    /// True when mirrored-session delivery is unavailable and stats go over WatchConnectivity.
    private var companionFallback = false

    var elapsedLabel: String { LiveWorkoutLogic.formatElapsed(elapsedSeconds) }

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
            companionFallback = false
            do {
                try await session.startMirroringToCompanionDevice()
            } catch {
                companionFallback = true
            }
            session.startActivity(with: start)
            try await builder.beginCollection(at: start)
            phase = .running
            startTicking()
            sendStats()
        } catch {
            statusMessage = "Could not start the Watch workout."
            phase = .idle
        }
    }

    func pause() {
        session?.pause()
        pauseBegan = Date()
        phase = LiveWorkoutLogic.reduce(phase, event: .pause)
        sendStats()
    }

    func resume() {
        if let pauseBegan {
            pausedAccumulated += Date().timeIntervalSince(pauseBegan)
        }
        pauseBegan = nil
        session?.resume()
        phase = LiveWorkoutLogic.reduce(phase, event: .resume)
        sendStats()
    }

    func end() {
        phase = LiveWorkoutLogic.reduce(phase, event: .end)
        session?.stopActivity(with: Date())
        sendStats()
    }

    private func remirror() async {
        guard let session else { return }
        do {
            try await session.startMirroringToCompanionDevice()
            companionFallback = false
        } catch {
            companionFallback = true
        }
        sendStats()
    }

    private func recoverIfNeeded() {
        store.recoverActiveWorkoutSession { [weak self] recovered, _ in
            Task { @MainActor in
                guard let self, let recovered else { return }
                self.phase = LiveWorkoutLogic.reduce(self.phase, event: .recover)
                recovered.delegate = self
                let builder = recovered.associatedWorkoutBuilder()
                builder.delegate = self
                self.session = recovered
                self.builder = builder
                self.startedAt = recovered.startDate ?? Date()
                do {
                    try await recovered.startMirroringToCompanionDevice()
                    self.companionFallback = false
                } catch {
                    self.companionFallback = true
                }
                if recovered.state == .paused {
                    self.phase = .paused
                } else {
                    self.phase = .running
                }
                self.startTicking()
                self.sendStats()
            }
        }
    }

    private func finishSaving() async {
        tick?.invalidate()
        tick = nil
        let end = Date()
        session?.end()
        do {
            try await builder?.endCollection(at: end)
            _ = try await builder?.finishWorkout()
            phase = LiveWorkoutLogic.reduce(phase, event: .saved)
            sendStats(saved: true)
        } catch {
            statusMessage = "Watch could not save this workout to Health."
            phase = .ended
            sendStats(saved: false)
        }
        session = nil
        builder = nil
    }

    private func startTicking() {
        tick?.invalidate()
        tick = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor in
                self?.refreshElapsed()
                self?.sendStats()
            }
        }
    }

    private func refreshElapsed() {
        guard let startedAt else { return }
        var paused = pausedAccumulated
        if let pauseBegan {
            paused += Date().timeIntervalSince(pauseBegan)
        }
        elapsedSeconds = max(0, Int(Date().timeIntervalSince(startedAt) - paused))
        effort = LiveWorkoutLogic.effortZone(heartRate: heartRate, birth: birth)
    }

    private func sendStats(saved: Bool = false) {
        refreshElapsed()
        let packet = LiveWorkoutPacket(
            elapsedSeconds: elapsedSeconds,
            heartRate: heartRate,
            activeCalories: activeCalories,
            phase: phase,
            savedToHealth: saved || phase == .ended,
            command: nil
        )
        guard let data = packet.encode() else { return }
        if let session, !companionFallback {
            session.sendToRemoteWorkoutSession(data: data) { [weak self] success, _ in
                guard !success else { return }
                Task { @MainActor in
                    self?.companionFallback = true
                    self?.sendViaConnectivity(data)
                }
            }
        }
        if companionFallback || session == nil {
            sendViaConnectivity(data)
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

    private func sendViaConnectivity(_ data: Data) {
        activateConnectivity()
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

    private func applyRemoteCommand(_ command: String) {
        switch command {
        case "pause": pause()
        case "resume": resume()
        case "end": end()
        default: break
        }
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
            self.companionFallback = true
            self.statusMessage = "iPhone is out of range. Stats stay on Watch."
            self.sendStats()
        }
    }
}

extension WatchWorkoutManager: WCSessionDelegate {
    nonisolated func session(
        _ session: WCSession,
        activationDidCompleteWith activationState: WCSessionActivationState,
        error: Error?
    ) {}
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
