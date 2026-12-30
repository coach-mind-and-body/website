import Foundation

/// Effort words shown next to heart rate. Thresholds use estimated max heart rate (220 − age).
enum EffortZone: String, Codable, Equatable, CaseIterable {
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
}

enum LiveWorkoutPhase: String, Codable, Equatable {
    case idle
    case starting
    case running
    case paused
    case ending
    case ended
    case disconnected
    case recovering
}

enum LiveWorkoutEvent: String, Equatable {
    case start
    case mirrored
    case pause
    case resume
    case end
    case saved
    case disconnect
    case reconnect
    case recover
    case reset
}

/// Pure helpers shared by iPhone, Watch, and unit tests. Heart rate and calories stay off the server.
enum LiveWorkoutLogic {
    static let easyUpperRatio = 0.60
    static let steadyUpperRatio = 0.75
    static let dedupeMinutes = 2
    static let savedByWatchKey = "liveWorkout.savedByWatch"
    static let lastPacketKey = "liveWorkout.lastPacket"
    /// User setting: live heart rate and calories from Apple Watch. Missing key means on.
    static let liveWatchStatsEnabledKey = "liveWatchStatsEnabled"
    static let liveWatchStatsDefault = true
    static let watchNotConnectedNote = "Apple Watch not connected"
    /// WatchConnectivity payload key used when HealthKit mirroring is unavailable.
    static let companionPacketKey = "liveWorkoutPacket"

    /// Default is on. A stored false is the only way this returns false.
    static func liveWatchStatsEnabled(defaults: UserDefaults = .standard) -> Bool {
        if defaults.object(forKey: liveWatchStatsEnabledKey) == nil {
            return liveWatchStatsDefault
        }
        return defaults.bool(forKey: liveWatchStatsEnabledKey)
    }

    static func setLiveWatchStatsEnabled(_ enabled: Bool, defaults: UserDefaults = .standard) {
        defaults.set(enabled, forKey: liveWatchStatsEnabledKey)
    }

    /// Try the Watch only when the setting is on and a Watch is paired.
    static func shouldAttemptWatchStart(settingOn: Bool, watchPaired: Bool) -> Bool {
        settingOn && watchPaired
    }

    /// After a Watch start or mirroring failure, keep the phone workout going.
    static func shouldFallbackToPhone(watchAttempted: Bool, watchStarted: Bool) -> Bool {
        watchAttempted && !watchStarted
    }

    /// Subtle stats-row note only when a paired Watch could not join. Unpaired phones stay quiet.
    static func watchFallbackNote(watchPaired: Bool, watchStarted: Bool) -> String? {
        if watchPaired && !watchStarted { return watchNotConnectedNote }
        return nil
    }

    /// `12:30` under an hour, `1:02:45` once hours appear. Seconds (and minutes when hours show) stay two digits.
    static func formatElapsed(_ seconds: Int) -> String {
        let total = max(0, seconds)
        let hours = total / 3600
        let minutes = (total % 3600) / 60
        let secs = total % 60
        if hours > 0 {
            return String(format: "%d:%02d:%02d", hours, minutes, secs)
        }
        return String(format: "%d:%02d", minutes, secs)
    }

    static func ageYears(from birth: DateComponents, now: Date = Date(), calendar: Calendar = .current) -> Int? {
        guard let date = calendar.date(from: birth) else { return nil }
        let years = calendar.dateComponents([.year], from: date, to: now).year
        guard let years, years >= 10, years <= 100 else { return nil }
        return years
    }

    /// `nil` when date of birth or heart rate is missing, so the UI can hide the effort word.
    static func effortZone(heartRate: Double?, birth: DateComponents?, now: Date = Date()) -> EffortZone? {
        guard let heartRate, heartRate > 0, let birth, let age = ageYears(from: birth, now: now) else {
            return nil
        }
        let maxHR = Double(220 - age)
        guard maxHR > 0 else { return nil }
        let ratio = heartRate / maxHR
        if ratio < easyUpperRatio { return .easy }
        if ratio < steadyUpperRatio { return .steady }
        return .strong
    }

    /// Skip the iPhone Health save when Watch already wrote the workout, or a nearby duration is already in Health.
    static func shouldSkipPhoneHealthSave(
        savedByWatch: Bool,
        existingDurationsMinutes: [Int],
        minutes: Int
    ) -> Bool {
        if savedByWatch { return true }
        return existingDurationsMinutes.contains { abs($0 - minutes) <= dedupeMinutes }
    }

    static func reduce(_ phase: LiveWorkoutPhase, event: LiveWorkoutEvent) -> LiveWorkoutPhase {
        switch (phase, event) {
        case (_, .reset):
            return .idle
        case (.idle, .start), (.ended, .start):
            return .starting
        case (.starting, .mirrored), (.recovering, .mirrored), (.disconnected, .reconnect):
            return .running
        case (.running, .pause), (.disconnected, .pause):
            return .paused
        case (.paused, .resume):
            return .running
        case (.running, .end), (.paused, .end), (.disconnected, .end), (.starting, .end):
            return .ending
        case (.ending, .saved), (.running, .saved), (.paused, .saved), (.disconnected, .saved):
            return .ended
        case (.running, .disconnect), (.paused, .disconnect), (.starting, .disconnect):
            return .disconnected
        case (.idle, .recover), (.ended, .recover), (.disconnected, .recover):
            return .recovering
        case (.recovering, .pause):
            return .paused
        case (.recovering, .resume), (.recovering, .mirrored):
            return .running
        default:
            return phase
        }
    }
}

/// Compact payload Watch sends to iPhone over the mirrored session. Never posted to the server.
struct LiveWorkoutPacket: Codable, Equatable {
    var elapsedSeconds: Int
    var heartRate: Double?
    var activeCalories: Double
    var phase: LiveWorkoutPhase
    var savedToHealth: Bool
    var command: String?

    static func decode(_ data: Data) -> LiveWorkoutPacket? {
        try? JSONDecoder().decode(LiveWorkoutPacket.self, from: data)
    }

    func encode() -> Data? {
        try? JSONEncoder().encode(self)
    }
}
