import SwiftUI

enum MBRTheme {
    static let forest = Color(red: 45 / 255, green: 59 / 255, blue: 45 / 255)
    static let gold = Color(red: 201 / 255, green: 169 / 255, blue: 110 / 255)
    static let cream = Color(red: 250 / 255, green: 245 / 255, blue: 245 / 255)
    static let rose = Color(red: 240 / 255, green: 232 / 255, blue: 228 / 255)
    static let muted = Color(red: 107 / 255, green: 122 / 255, blue: 107 / 255)
    static let easy = Color(red: 140 / 255, green: 184 / 255, blue: 140 / 255)
    static let steady = Color(red: 201 / 255, green: 169 / 255, blue: 110 / 255)
    static let strong = Color(red: 230 / 255, green: 115 / 255, blue: 122 / 255)

    static let serif = Font.system(.largeTitle, design: .serif).weight(.bold)
    static let title = Font.system(.title, design: .serif).weight(.bold)
}

enum WorkoutEffort: String, Codable, Hashable {
    case easy
    case steady
    case strong

    var word: String {
        switch self {
        case .easy: return "Easy"
        case .steady: return "Steady"
        case .strong: return "Strong"
        }
    }

    var color: Color {
        switch self {
        case .easy: return MBRTheme.easy
        case .steady: return MBRTheme.steady
        case .strong: return MBRTheme.strong
        }
    }

    static func from(heartRate: Int?) -> WorkoutEffort {
        guard let heartRate else { return .steady }
        if heartRate < 110 { return .easy }
        if heartRate < 140 { return .steady }
        return .strong
    }

    static func parse(_ raw: String?) -> WorkoutEffort? {
        guard let raw else { return nil }
        return WorkoutEffort(rawValue: raw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())
    }
}

enum WorkoutClock {
    static func label(_ seconds: Double) -> String {
        let total = max(0, Int(seconds.rounded(.down)))
        let hours = total / 3600
        let minutes = (total % 3600) / 60
        let secs = total % 60
        if hours > 0 {
            return String(format: "%d:%02d:%02d", hours, minutes, secs)
        }
        return String(format: "%d:%02d", minutes, secs)
    }

    static func currentInterval(in intervals: [WorkoutInterval], at seconds: Double) -> WorkoutInterval? {
        guard !intervals.isEmpty else { return nil }
        if let match = intervals.last(where: { seconds + 0.05 >= $0.startTime && seconds < $0.endTime }) {
            return match
        }
        if seconds < (intervals.first?.startTime ?? 0) {
            return intervals.first
        }
        return intervals.last
    }

    static func remaining(in interval: WorkoutInterval?, at seconds: Double) -> Double {
        guard let interval else { return 0 }
        return max(0, interval.endTime - seconds)
    }
}
