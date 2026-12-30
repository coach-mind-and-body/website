import SwiftUI

struct WorkoutPlayerView: View {
    let video: WorkoutVideo
    var demoMode: Bool
    @Bindable var auth: AuthStore
    var statsStore: WatchStatsStore
    var statsListener: WatchStatsListener
    var onClose: () -> Void

    @State private var session = PlaybackSession()
    @State private var loading = true
    @State private var refreshTask: Task<Void, Never>?
    #if DEBUG
    @State private var demoSimulator = DemoStatsSimulator()
    #endif

    var body: some View {
        ZStack {
            MBRTheme.forest.ignoresSafeArea()
            if video.isLocked && !demoMode {
                VStack(spacing: 28) {
                    MembershipPromptView(auth: auth, signedInWithoutMembership: auth.isSignedIn)
                    Button("Back to library", action: onClose)
                }
            } else if loading {
                ProgressView("Loading workout…")
                    .tint(MBRTheme.gold)
                    .foregroundStyle(MBRTheme.cream)
            } else if let errorMessage = session.errorMessage {
                errorCard(errorMessage)
            } else if video.isYouTube && !demoMode {
                youtubeCard
            } else if let url = session.playbackURL {
                TVPlayerController(
                    playbackURL: url,
                    title: video.title,
                    intervals: session.intervals,
                    overlay: overlay,
                    onTime: { seconds, duration, playing in
                        session.tick(seconds: seconds, duration: duration, playing: playing)
                    },
                    onEnded: onClose
                )
                .ignoresSafeArea()
            } else {
                errorCard("This workout is not playable yet.")
            }
        }
        .onExitCommand(perform: onClose)
        .task {
            await start()
        }
        .onDisappear {
            refreshTask?.cancel()
            #if DEBUG
            demoSimulator.stop()
            if demoMode {
                statsStore.reset()
            }
            #endif
        }
    }

    private var overlay: WorkoutOverlayView {
        WorkoutOverlayView(
            chapterTitle: session.currentInterval?.title ?? video.title,
            remainingSeconds: session.remainingSeconds,
            elapsedSeconds: session.currentSeconds,
            stats: statsStore.latest,
            statsVisible: statsStore.latest != nil,
            demoMode: demoMode
        )
    }

    private var youtubeCard: some View {
        VStack(spacing: 18) {
            Text(video.title)
                .font(MBRTheme.title)
                .foregroundStyle(MBRTheme.cream)
            Text("Watch this one on your iPhone. Full follow-along workouts play here on Apple TV.")
                .font(.title3)
                .foregroundStyle(MBRTheme.rose)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 900)
            Button("Back to library", action: onClose)
        }
        .padding(48)
    }

    private func errorCard(_ message: String) -> some View {
        VStack(spacing: 18) {
            Text("Could not start this workout")
                .font(MBRTheme.title)
                .foregroundStyle(MBRTheme.cream)
            Text(message)
                .font(.title3)
                .foregroundStyle(MBRTheme.rose)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 900)
            Button("Back to library", action: onClose)
        }
        .padding(48)
    }

    private func start() async {
        session.title = video.title
        session.intervals = video.intervals
        statsListener.start(store: statsStore)
        if video.isLocked && !demoMode {
            loading = false
            return
        }
        #if DEBUG
        if demoMode {
            session.playbackURL = DemoWorkout.sampleHLS
            session.intervals = DemoWorkout.intervals
            loading = false
            demoSimulator.start(store: statsStore) { session.currentSeconds }
            return
        }
        #endif
        await loadPlayback()
    }

    private func loadPlayback() async {
        loading = session.playbackURL == nil
        session.errorMessage = nil
        do {
            let result: WorkoutPlayback = try await auth.client.query(
                "fitness.getPlaybackUrl",
                input: WorkoutPlaybackInput(id: video.id),
                cachePolicy: .reloadIgnoringLocalCacheData
            )
            if let raw = result.intervalsJson {
                let parsed = WorkoutVideo.parseIntervals(raw)
                if !parsed.isEmpty { session.intervals = parsed }
            }
            if result.kind == "youtube" {
                loading = false
                return
            }
            guard let raw = result.playbackUrl, let url = URL(string: raw) else {
                session.errorMessage = "This workout is not playable yet."
                loading = false
                return
            }
            session.playbackURL = url
            loading = false
            scheduleRefresh(expiresAt: result.expiresAt)
        } catch {
            if !error.isCancellation {
                session.errorMessage = error.localizedDescription
            }
            loading = false
        }
    }

    private func scheduleRefresh(expiresAt: String?) {
        refreshTask?.cancel()
        guard let expiresAt, let date = ISO8601Stamp.parse(expiresAt) else { return }
        let delay = max(30, date.timeIntervalSinceNow - 5 * 60)
        refreshTask = Task {
            try? await Task.sleep(for: .seconds(delay))
            guard !Task.isCancelled else { return }
            await loadPlayback()
        }
    }
}
