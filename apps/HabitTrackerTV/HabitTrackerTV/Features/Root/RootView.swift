import SwiftUI

struct RootView: View {
    @Bindable var auth: AuthStore
    @State private var library = LibraryViewModel()
    @State private var statsStore = WatchStatsStore()
    @State private var statsListener = WatchStatsListener()
    #if DEBUG
    @State private var demoMode = UserDefaults.standard.bool(forKey: "mbr.tv.demoMode")
    #else
    @State private var demoMode = false
    #endif
    @State private var showLogin = false
    @State private var playing: PlayingWorkout?

    var body: some View {
        Group {
            if auth.isRestoring {
                ZStack {
                    MBRTheme.cream.ignoresSafeArea()
                    ProgressView("Opening Mind & Body Reset…")
                        .tint(MBRTheme.forest)
                }
            } else {
                LibraryView(
                    auth: auth,
                    library: library,
                    statsListener: statsListener,
                    demoMode: $demoMode,
                    onPlay: { video, demo in
                        playing = PlayingWorkout(video: video, demo: demo)
                    },
                    onSignIn: { showLogin = true }
                )
            }
        }
        .preferredColorScheme(.light)
        .task { await auth.restore() }
        .onAppear { statsListener.start(store: statsStore) }
        #if DEBUG
        .onChange(of: demoMode) { _, value in
            UserDefaults.standard.set(value, forKey: "mbr.tv.demoMode")
        }
        #endif
        .sheet(isPresented: $showLogin) {
            LoginView(auth: auth)
        }
        .fullScreenCover(item: $playing) { item in
            WorkoutPlayerView(
                video: item.video,
                demoMode: item.demo,
                auth: auth,
                statsStore: statsStore,
                statsListener: statsListener,
                onClose: { playing = nil }
            )
        }
    }
}

private struct PlayingWorkout: Identifiable {
    let video: WorkoutVideo
    let demo: Bool
    var id: String { "\(video.id)-\(demo)" }
}
