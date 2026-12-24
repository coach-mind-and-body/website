import Foundation

@MainActor
final class DemoStatsSimulator {
    private var task: Task<Void, Never>?

    func start(store: WatchStatsStore, elapsed: @escaping () -> Double) {
        stop()
        task = Task {
            var calories = 12
            while !Task.isCancelled {
                let seconds = elapsed()
                let wave = sin(seconds / 9)
                let heartRate = Int((124 + wave * 22).rounded())
                calories = 12 + Int(seconds / 6)
                let packet = WatchStatsPacket(
                    v: 1,
                    heartRate: heartRate,
                    effort: WorkoutEffort.from(heartRate: heartRate).rawValue,
                    calories: calories,
                    elapsedSeconds: seconds,
                    updatedAt: nil
                )
                store.apply(packet, source: "Preview Watch")
                try? await Task.sleep(for: .milliseconds(800))
            }
        }
    }

    func stop() {
        task?.cancel()
        task = nil
    }
}
