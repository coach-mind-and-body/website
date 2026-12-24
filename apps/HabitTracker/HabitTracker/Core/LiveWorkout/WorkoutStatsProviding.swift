import Foundation

/// Live Watch stats the iPhone UI can read. Heart rate and calories stay on this device.
protocol WorkoutStatsProviding: AnyObject {
    var heartRate: Double? { get }
    var activeCalories: Double { get }
    var elapsedSeconds: Int { get }
    var effort: EffortZone? { get }
    var phase: LiveWorkoutPhase { get }
    var statsAreActive: Bool { get }
    var savedByWatch: Bool { get }
}

struct LiveWorkoutStats: Equatable {
    var heartRate: Double?
    var activeCalories: Double
    var elapsedSeconds: Int
    var effort: EffortZone?
    var phase: LiveWorkoutPhase
    var savedToHealth: Bool

    static let empty = LiveWorkoutStats(
        heartRate: nil,
        activeCalories: 0,
        elapsedSeconds: 0,
        effort: nil,
        phase: .idle,
        savedToHealth: false
    )

    var elapsedLabel: String { LiveWorkoutLogic.formatElapsed(elapsedSeconds) }

    var heartRateLabel: String {
        guard let heartRate, heartRate > 0 else { return "—" }
        return "\(Int(heartRate.rounded()))"
    }

    var caloriesLabel: String {
        "\(Int(activeCalories.rounded()))"
    }
}
