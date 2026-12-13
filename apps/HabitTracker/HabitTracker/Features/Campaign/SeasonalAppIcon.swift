import UIKit

/// Switches the home-screen icon to the Christmas version for December and back on January 1.
/// iOS shows its own one-line "You have changed the icon" alert on each switch; that can't be hidden.
/// The App Store icon never changes.
enum SeasonalAppIcon {
    /// Name of the alternate icon set in Assets.xcassets (listed in
    /// ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES).
    static let holidayIcon = "AppIconHoliday"

    /// December 1 through December 31, in Mountain time.
    static func wantsHoliday(at date: Date = Date()) -> Bool {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = AppConfig.mountainTimeZone
        return calendar.component(.month, from: date) == 12
    }

    @MainActor
    static func applyIfNeeded() {
        let app = UIApplication.shared
        guard app.supportsAlternateIcons, app.applicationState == .active else { return }
        let wanted: String? = wantsHoliday() ? holidayIcon : nil
        guard app.alternateIconName != wanted else { return }
        app.setAlternateIconName(wanted) { error in
            if let error {
                print("[AppIcon] switch failed: \(error.localizedDescription)")
            }
        }
    }
}
