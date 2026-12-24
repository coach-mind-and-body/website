import Foundation

enum AppGroup {
    static var defaults: UserDefaults {
        UserDefaults(suiteName: AppConfig.appGroupId) ?? .standard
    }

    static let snapshotKey = "widget.snapshot.v1"
    static let snapshotFileName = "widget-snapshot.json"

    /// Shared container both the app and the widget can read, even if UserDefaults is briefly stale.
    static var containerURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppConfig.appGroupId)
    }

    static var snapshotFileURL: URL? {
        containerURL?.appendingPathComponent(snapshotFileName)
    }
}
