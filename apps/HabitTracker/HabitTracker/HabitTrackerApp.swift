import SwiftUI
import UIKit

final class PushAppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        NotificationService.installDelegate()
        // HealthKit may launch this app in the background when Watch starts mirroring.
        LiveWorkoutController.shared.prepareMirroring()
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        let token = deviceToken.map { String(format: "%02.2hhx", $0) }.joined()
        DeviceTokenStore.save(token)
        NotificationCenter.default.post(name: .mbrDeviceToken, object: token)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("[Push] remote registration failed: \(error.localizedDescription)")
    }

    func application(
        _ application: UIApplication,
        continue userActivity: NSUserActivity,
        restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
    ) -> Bool {
        guard userActivity.activityType == NSUserActivityTypeBrowsingWeb,
              let url = userActivity.webpageURL else { return false }
        DeepLink.open(url, applyToken: { _ in })
        return true
    }
}

@main
struct HabitTrackerApp: App {
    @UIApplicationDelegateAdaptor(PushAppDelegate.self) private var pushDelegate
    @State private var auth = AuthStore()
    @State private var health = HealthKitService()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        NotificationService.installDelegate()
        LiveWorkoutController.shared.prepareMirroring()
        WorkoutCastManager.configureIfAvailable()
    }

    var body: some Scene {
        WindowGroup {
            RootView(auth: auth, health: health)
                .preferredColorScheme(.light)
                .onOpenURL { url in
                    DeepLink.open(url) { token in
                        Task { await auth.applyTokenOnly(token) }
                    }
                }
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    guard let url = activity.webpageURL else { return }
                    DeepLink.open(url, applyToken: { _ in })
                }
                .onChange(of: scenePhase) { _, phase in
                    if phase == .background || phase == .inactive {
                        WidgetReloader.reload()
                    }
                    guard phase == .active else { return }
                    // Christmas icon in December, regular icon from January 1.
                    // A short delay: iOS ignores icon changes made while the app is still launching.
                    Task { @MainActor in
                        try? await Task.sleep(for: .seconds(1))
                        SeasonalAppIcon.applyIfNeeded()
                    }
                }
        }
    }
}
