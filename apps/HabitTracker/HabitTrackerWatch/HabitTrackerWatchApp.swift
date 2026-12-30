import HealthKit
import SwiftUI
import WatchKit

final class WatchAppDelegate: NSObject, WKApplicationDelegate {
    func applicationDidFinishLaunching() {
        Task { @MainActor in
            WatchWorkoutManager.shared.prepare()
        }
    }

    func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
        Task { @MainActor in
            WatchWorkoutManager.shared.handle(workoutConfiguration)
        }
    }

    func handleActiveWorkoutRecovery() {
        Task { @MainActor in
            WatchWorkoutManager.shared.prepare()
        }
    }
}

@main
struct HabitTrackerWatchApp: App {
    @WKApplicationDelegateAdaptor(WatchAppDelegate.self) private var delegate
    @ObservedObject private var manager = WatchWorkoutManager.shared

    var body: some Scene {
        WindowGroup {
            WatchRootView(manager: manager)
        }
    }
}
