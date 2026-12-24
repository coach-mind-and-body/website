import SwiftUI

@main
struct HabitTrackerTVApp: App {
    @State private var auth = AuthStore()

    var body: some Scene {
        WindowGroup {
            RootView(auth: auth)
        }
    }
}
