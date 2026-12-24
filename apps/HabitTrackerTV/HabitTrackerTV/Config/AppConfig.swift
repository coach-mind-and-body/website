import Foundation

enum AppConfig {
    static let displayName = "Mind & Body Reset"
    static let apiRoot = URL(string: "https://mindandbodyresetcoach.com")!
    /// Same Apple Developer prefix as the iOS Habit Tracker app.
    static let bundleId = "com.mindandbodyreset.habittracker.tv"
    static let bonjourServiceType = "_mbr-workout._tcp"
    static let coachName = "Lee Anne"
    static let membershipURL = URL(string: "https://mindandbodyresetcoach.com/join")!

    static var trpcURL: URL { apiRoot.appending(path: "api/trpc") }
    static var loginURL: URL { apiRoot.appending(path: "api/auth/login") }
}
