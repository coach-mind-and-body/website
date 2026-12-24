import Foundation
import WidgetKit

struct WidgetSnapshot: Codable, Equatable {
    var dateStr: String
    var habitsDone: Int
    var habitsTotal: Int
    var proteinGrams: Int
    var proteinGoal: Int
    var nextHabitTitle: String?
    var updatedAt: Date
    var stepsToday: Int
    var moveMinutes: Int
    var sleepHours: Double
    var challengeEnrolled: Bool
    var challengeBeforeStart: Bool
    var challengeDayN: Int
    var challengeDayTitle: String
    var challengeIsLive: Bool
    var challengeDone: Bool
    var challengeName: String
    var calories: Int
    var waterAmount: Int
    var waterGoal: Int
    var waterUnit: String
    var latestWorkoutTitle: String?
    var latestWorkoutMinutes: Int
    var latestWorkoutDateStr: String
    var weightPounds: Double

    static var empty: WidgetSnapshot {
        WidgetSnapshot(
            dateStr: "",
            habitsDone: 0,
            habitsTotal: 0,
            proteinGrams: 0,
            proteinGoal: 100,
            nextHabitTitle: nil,
            updatedAt: Date(),
            stepsToday: 0,
            moveMinutes: 0,
            sleepHours: 0,
            challengeEnrolled: false,
            challengeBeforeStart: false,
            challengeDayN: 0,
            challengeDayTitle: "",
            challengeIsLive: false,
            challengeDone: false,
            challengeName: "",
            calories: 0,
            waterAmount: 0,
            waterGoal: 0,
            waterUnit: "",
            latestWorkoutTitle: nil,
            latestWorkoutMinutes: 0,
            latestWorkoutDateStr: "",
            weightPounds: 0
        )
    }

    var inChallenge: Bool {
        challengeEnrolled && (challengeDayN > 0 || challengeBeforeStart)
    }

    var mindsetLine: String {
        MindsetLine.forDate(dateStr)
    }

    var habitLine: String {
        guard habitsTotal > 0 else { return "No habits yet" }
        return "\(habitsDone)/\(habitsTotal) today"
    }

    var daily3Line: String {
        guard habitsTotal > 0 else { return "Daily 3" }
        return "\(habitsDone)/\(habitsTotal)"
    }

    var proteinLine: String {
        "\(proteinGrams)g protein"
    }

    var moveLine: String {
        "\(moveMinutes) min · \(stepsToday.formatted()) steps"
    }

    var waterLine: String {
        if waterGoal > 0 {
            let unit = waterUnit.isEmpty ? "" : " \(waterUnit)"
            return "\(waterAmount)/\(waterGoal)\(unit)"
        }
        if waterAmount > 0 {
            let unit = waterUnit.isEmpty ? "" : " \(waterUnit)"
            return "\(waterAmount)\(unit)"
        }
        return "Water"
    }

    var hasWorkoutToday: Bool {
        guard let title = latestWorkoutTitle, !title.isEmpty else { return false }
        return latestWorkoutDateStr == MountainDate.today() || latestWorkoutDateStr == dateStr
    }

    var workoutTitleLine: String {
        if hasWorkoutToday, let title = latestWorkoutTitle, !title.isEmpty {
            return title
        }
        return "No workout yet"
    }

    var workoutDetailLine: String {
        if hasWorkoutToday {
            if latestWorkoutMinutes > 0 {
                return "\(latestWorkoutMinutes) min · today"
            }
            return "Logged today"
        }
        return "Log a walk or workout"
    }

    enum CodingKeys: String, CodingKey {
        case dateStr, habitsDone, habitsTotal, proteinGrams, proteinGoal
        case nextHabitTitle, updatedAt, stepsToday, moveMinutes, sleepHours
        case challengeEnrolled, challengeBeforeStart, challengeDayN, challengeDayTitle
        case challengeIsLive, challengeDone, challengeName
        case calories, waterAmount, waterGoal, waterUnit
        case latestWorkoutTitle, latestWorkoutMinutes, latestWorkoutDateStr, weightPounds
    }

    init(
        dateStr: String,
        habitsDone: Int,
        habitsTotal: Int,
        proteinGrams: Int,
        proteinGoal: Int,
        nextHabitTitle: String?,
        updatedAt: Date,
        stepsToday: Int = 0,
        moveMinutes: Int = 0,
        sleepHours: Double = 0,
        challengeEnrolled: Bool = false,
        challengeBeforeStart: Bool = false,
        challengeDayN: Int = 0,
        challengeDayTitle: String = "",
        challengeIsLive: Bool = false,
        challengeDone: Bool = false,
        challengeName: String = "",
        calories: Int = 0,
        waterAmount: Int = 0,
        waterGoal: Int = 0,
        waterUnit: String = "",
        latestWorkoutTitle: String? = nil,
        latestWorkoutMinutes: Int = 0,
        latestWorkoutDateStr: String = "",
        weightPounds: Double = 0
    ) {
        self.dateStr = dateStr
        self.habitsDone = habitsDone
        self.habitsTotal = habitsTotal
        self.proteinGrams = proteinGrams
        self.proteinGoal = proteinGoal
        self.nextHabitTitle = nextHabitTitle
        self.updatedAt = updatedAt
        self.stepsToday = stepsToday
        self.moveMinutes = moveMinutes
        self.sleepHours = sleepHours
        self.challengeEnrolled = challengeEnrolled
        self.challengeBeforeStart = challengeBeforeStart
        self.challengeDayN = challengeDayN
        self.challengeDayTitle = challengeDayTitle
        self.challengeIsLive = challengeIsLive
        self.challengeDone = challengeDone
        self.challengeName = challengeName
        self.calories = calories
        self.waterAmount = waterAmount
        self.waterGoal = waterGoal
        self.waterUnit = waterUnit
        self.latestWorkoutTitle = latestWorkoutTitle
        self.latestWorkoutMinutes = latestWorkoutMinutes
        self.latestWorkoutDateStr = latestWorkoutDateStr
        self.weightPounds = weightPounds
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        dateStr = try c.decodeIfPresent(String.self, forKey: .dateStr) ?? ""
        habitsDone = try c.decodeIfPresent(Int.self, forKey: .habitsDone) ?? 0
        habitsTotal = try c.decodeIfPresent(Int.self, forKey: .habitsTotal) ?? 0
        proteinGrams = try c.decodeIfPresent(Int.self, forKey: .proteinGrams) ?? 0
        proteinGoal = try c.decodeIfPresent(Int.self, forKey: .proteinGoal) ?? 100
        nextHabitTitle = try c.decodeIfPresent(String.self, forKey: .nextHabitTitle)
        updatedAt = try c.decodeIfPresent(Date.self, forKey: .updatedAt) ?? Date()
        stepsToday = try c.decodeIfPresent(Int.self, forKey: .stepsToday) ?? 0
        moveMinutes = try c.decodeIfPresent(Int.self, forKey: .moveMinutes) ?? 0
        sleepHours = try c.decodeIfPresent(Double.self, forKey: .sleepHours) ?? 0
        challengeEnrolled = try c.decodeIfPresent(Bool.self, forKey: .challengeEnrolled) ?? false
        challengeBeforeStart = try c.decodeIfPresent(Bool.self, forKey: .challengeBeforeStart) ?? false
        challengeDayN = try c.decodeIfPresent(Int.self, forKey: .challengeDayN) ?? 0
        challengeDayTitle = try c.decodeIfPresent(String.self, forKey: .challengeDayTitle) ?? ""
        challengeIsLive = try c.decodeIfPresent(Bool.self, forKey: .challengeIsLive) ?? false
        challengeDone = try c.decodeIfPresent(Bool.self, forKey: .challengeDone) ?? false
        challengeName = try c.decodeIfPresent(String.self, forKey: .challengeName) ?? ""
        calories = try c.decodeIfPresent(Int.self, forKey: .calories) ?? 0
        waterAmount = try c.decodeIfPresent(Int.self, forKey: .waterAmount) ?? 0
        waterGoal = try c.decodeIfPresent(Int.self, forKey: .waterGoal) ?? 0
        waterUnit = try c.decodeIfPresent(String.self, forKey: .waterUnit) ?? ""
        latestWorkoutTitle = try c.decodeIfPresent(String.self, forKey: .latestWorkoutTitle)
        latestWorkoutMinutes = try c.decodeIfPresent(Int.self, forKey: .latestWorkoutMinutes) ?? 0
        latestWorkoutDateStr = try c.decodeIfPresent(String.self, forKey: .latestWorkoutDateStr) ?? ""
        weightPounds = try c.decodeIfPresent(Double.self, forKey: .weightPounds) ?? 0
    }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(dateStr, forKey: .dateStr)
        try c.encode(habitsDone, forKey: .habitsDone)
        try c.encode(habitsTotal, forKey: .habitsTotal)
        try c.encode(proteinGrams, forKey: .proteinGrams)
        try c.encode(proteinGoal, forKey: .proteinGoal)
        try c.encodeIfPresent(nextHabitTitle, forKey: .nextHabitTitle)
        try c.encode(updatedAt, forKey: .updatedAt)
        try c.encode(stepsToday, forKey: .stepsToday)
        try c.encode(moveMinutes, forKey: .moveMinutes)
        try c.encode(sleepHours, forKey: .sleepHours)
        try c.encode(challengeEnrolled, forKey: .challengeEnrolled)
        try c.encode(challengeBeforeStart, forKey: .challengeBeforeStart)
        try c.encode(challengeDayN, forKey: .challengeDayN)
        try c.encode(challengeDayTitle, forKey: .challengeDayTitle)
        try c.encode(challengeIsLive, forKey: .challengeIsLive)
        try c.encode(challengeDone, forKey: .challengeDone)
        try c.encode(challengeName, forKey: .challengeName)
        try c.encode(calories, forKey: .calories)
        try c.encode(waterAmount, forKey: .waterAmount)
        try c.encode(waterGoal, forKey: .waterGoal)
        try c.encode(waterUnit, forKey: .waterUnit)
        try c.encodeIfPresent(latestWorkoutTitle, forKey: .latestWorkoutTitle)
        try c.encode(latestWorkoutMinutes, forKey: .latestWorkoutMinutes)
        try c.encode(latestWorkoutDateStr, forKey: .latestWorkoutDateStr)
        try c.encode(weightPounds, forKey: .weightPounds)
    }
}

enum MindsetLine {
    static let lines = [
        "Mind over problems.",
        "Progress, not perfection.",
        "Quiet the noise. Keep one promise.",
        "What you do today is a vote.",
        "Small kept promises rebuild trust.",
        "No scoreboard. Just today.",
        "The body follows the mind you practice.",
        "You don’t have to win the day. Show up.",
    ]

    static func forDate(_ dateStr: String) -> String {
        let sum = dateStr.unicodeScalars.reduce(0) { $0 + Int($1.value) }
        let idx = lines.isEmpty ? 0 : abs(sum) % lines.count
        return lines[idx]
    }
}

enum WidgetSnapshotStore {
    static func save(_ snapshot: WidgetSnapshot) {
        guard let data = try? JSONEncoder().encode(snapshot) else { return }
        let defaults = AppGroup.defaults
        defaults.set(data, forKey: AppGroup.snapshotKey)
        defaults.synchronize()
        if let url = AppGroup.snapshotFileURL {
            try? data.write(to: url, options: .atomic)
        }
    }

    static func load() -> WidgetSnapshot {
        if let url = AppGroup.snapshotFileURL,
           let data = try? Data(contentsOf: url),
           let snap = try? JSONDecoder().decode(WidgetSnapshot.self, from: data) {
            return snap
        }
        guard
            let data = AppGroup.defaults.data(forKey: AppGroup.snapshotKey),
            let snap = try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
        else { return .empty }
        return snap
    }
}

enum WidgetReloader {
    static let kind = "HabitTrackerWidget"

    static func reload() {
        let center = WidgetCenter.shared
        center.reloadTimelines(ofKind: kind)
        center.reloadAllTimelines()
    }
}

enum WidgetSync {
    static func publish(_ snapshot: WidgetSnapshot) {
        WidgetSnapshotStore.save(snapshot)
        WidgetReloader.reload()
    }

    static func patch(_ mutate: (inout WidgetSnapshot) -> Void) {
        var snap = WidgetSnapshotStore.load()
        let today = MountainDate.today()
        if snap.dateStr != today {
            snap = rolledToToday(snap, today: today)
        }
        mutate(&snap)
        snap.dateStr = today
        snap.updatedAt = Date()
        publish(snap)
    }

    static func setLatestWorkout(title: String?, minutes: Int, dateStr: String) {
        patch { snap in
            snap.latestWorkoutTitle = title
            snap.latestWorkoutMinutes = minutes
            snap.latestWorkoutDateStr = dateStr
            if minutes > 0 {
                snap.moveMinutes = max(snap.moveMinutes, minutes)
            }
        }
    }

    static func setMeals(calories: Int, proteinGrams: Int) {
        patch { snap in
            snap.calories = calories
            snap.proteinGrams = proteinGrams
        }
    }

    static func reloadFromStore() {
        WidgetReloader.reload()
    }

    private static func rolledToToday(_ snap: WidgetSnapshot, today: String) -> WidgetSnapshot {
        var next = snap
        next.dateStr = today
        next.habitsDone = 0
        next.proteinGrams = 0
        next.calories = 0
        next.waterAmount = 0
        next.stepsToday = 0
        next.moveMinutes = 0
        next.nextHabitTitle = nil
        if next.latestWorkoutDateStr != today {
            next.latestWorkoutTitle = nil
            next.latestWorkoutMinutes = 0
            next.latestWorkoutDateStr = ""
        }
        return next
    }
}
