import AVFoundation
import AVKit
import MediaPlayer
import SwiftUI
import UIKit

enum WorkoutResumeStore {
    static func key(userId: Int, videoId: Int) -> String {
        "workout.resume.\(userId).\(videoId)"
    }

    static func load(userId: Int, videoId: Int) -> Double {
        UserDefaults.standard.double(forKey: key(userId: userId, videoId: videoId))
    }

    static func save(userId: Int, videoId: Int, seconds: Double) {
        guard seconds.isFinite, seconds > 1 else { return }
        UserDefaults.standard.set(seconds, forKey: key(userId: userId, videoId: videoId))
    }

    static func clear(userId: Int, videoId: Int) {
        UserDefaults.standard.removeObject(forKey: key(userId: userId, videoId: videoId))
    }
}

enum WorkoutAudioSession {
    static func activate() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .moviePlayback, options: [])
        try? session.setActive(true)
    }
}

/// Native Stream player: fullscreen, AirPlay, PiP, background audio, resume, interval markers.
struct StreamWorkoutPlayer: UIViewControllerRepresentable {
    let playbackURL: URL
    let title: String
    let videoId: Int
    let userId: Int
    let intervals: [WorkoutInterval]
    var startSeconds: Double = 0
    var onTime: ((Double) -> Void)? = nil
    var liveStats: LiveWorkoutStats? = nil

    func makeCoordinator() -> Coordinator {
        Coordinator(title: title, videoId: videoId, userId: userId, intervals: intervals, onTime: onTime)
    }

    func makeUIViewController(context: Context) -> AVPlayerViewController {
        WorkoutAudioSession.activate()
        let controller = AVPlayerViewController()
        controller.allowsPictureInPicturePlayback = true
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        controller.updatesNowPlayingInfoCenter = true
        controller.videoGravity = .resizeAspect
        context.coordinator.attach(to: controller, url: playbackURL, startSeconds: startSeconds)
        context.coordinator.installStatsOverlay(on: controller, stats: liveStats)
        return controller
    }

    func updateUIViewController(_ controller: AVPlayerViewController, context: Context) {
        context.coordinator.onTime = onTime
        if context.coordinator.loadedURL != playbackURL {
            context.coordinator.attach(to: controller, url: playbackURL, startSeconds: startSeconds)
        } else if startSeconds > 0, abs((context.coordinator.player?.currentTime().seconds ?? 0) - startSeconds) > 1.25 {
            context.coordinator.seek(to: startSeconds)
        }
        context.coordinator.installStatsOverlay(on: controller, stats: liveStats)
    }

    static func dismantleUIViewController(_ controller: AVPlayerViewController, coordinator: Coordinator) {
        coordinator.tearDown()
        controller.player = nil
    }

    final class Coordinator: NSObject {
        let title: String
        let videoId: Int
        let userId: Int
        let intervals: [WorkoutInterval]
        var onTime: ((Double) -> Void)?
        var player: AVPlayer?
        var loadedURL: URL?
        private var timeObserver: Any?
        private var endObserver: NSObjectProtocol?
        private var statsHost: UIHostingController<LandscapeLiveStatsStack>?

        init(title: String, videoId: Int, userId: Int, intervals: [WorkoutInterval], onTime: ((Double) -> Void)?) {
            self.title = title
            self.videoId = videoId
            self.userId = userId
            self.intervals = intervals
            self.onTime = onTime
        }

        func attach(to controller: AVPlayerViewController, url: URL, startSeconds: Double) {
            tearDown()
            loadedURL = url
            let item = AVPlayerItem(url: url)
            item.navigationMarkerGroups = markerGroups()
            let player = AVPlayer(playerItem: item)
            player.allowsExternalPlayback = true
            player.usesExternalPlaybackWhileExternalScreenIsActive = true
            self.player = player
            controller.player = player

            let resume = startSeconds > 0 ? startSeconds : WorkoutResumeStore.load(userId: userId, videoId: videoId)
            if resume > 1 {
                player.seek(to: CMTime(seconds: resume, preferredTimescale: 600))
            }

            timeObserver = player.addPeriodicTimeObserver(
                forInterval: CMTime(seconds: 1, preferredTimescale: 600),
                queue: .main
            ) { [weak self] time in
                guard let self else { return }
                let seconds = time.seconds
                guard seconds.isFinite else { return }
                WorkoutResumeStore.save(userId: self.userId, videoId: self.videoId, seconds: seconds)
                self.publishNowPlaying(player: player, seconds: seconds)
                self.onTime?(seconds)
            }

            endObserver = NotificationCenter.default.addObserver(
                forName: .AVPlayerItemDidPlayToEndTime,
                object: item,
                queue: .main
            ) { [weak self] _ in
                guard let self else { return }
                WorkoutResumeStore.clear(userId: self.userId, videoId: self.videoId)
            }

            publishNowPlaying(player: player, seconds: resume)
        }

        func seek(to seconds: Double) {
            player?.seek(to: CMTime(seconds: seconds, preferredTimescale: 600))
        }

        /// Pins a slim stats stack to the trailing pillarbox so native playback controls stay free.
        func installStatsOverlay(on controller: AVPlayerViewController, stats: LiveWorkoutStats?) {
            guard let overlay = controller.contentOverlayView else { return }
            let landscape = overlay.window?.windowScene?.interfaceOrientation.isLandscape
                ?? (overlay.bounds.width > overlay.bounds.height && overlay.bounds.height > 220)
            guard let stats, landscape else {
                statsHost?.view.removeFromSuperview()
                statsHost = nil
                return
            }
            if let statsHost {
                statsHost.rootView = LandscapeLiveStatsStack(stats: stats)
                overlay.bringSubviewToFront(statsHost.view)
                return
            }
            let host = UIHostingController(rootView: LandscapeLiveStatsStack(stats: stats))
            host.view.backgroundColor = .clear
            host.view.translatesAutoresizingMaskIntoConstraints = false
            overlay.addSubview(host.view)
            NSLayoutConstraint.activate([
                host.view.trailingAnchor.constraint(equalTo: overlay.safeAreaLayoutGuide.trailingAnchor, constant: -10),
                host.view.centerYAnchor.constraint(equalTo: overlay.centerYAnchor),
                host.view.widthAnchor.constraint(lessThanOrEqualToConstant: 92),
            ])
            statsHost = host
        }

        func tearDown() {
            if let timeObserver, let player {
                player.removeTimeObserver(timeObserver)
            }
            timeObserver = nil
            if let endObserver {
                NotificationCenter.default.removeObserver(endObserver)
            }
            endObserver = nil
            if let player {
                let seconds = player.currentTime().seconds
                if seconds.isFinite {
                    WorkoutResumeStore.save(userId: userId, videoId: videoId, seconds: seconds)
                }
                player.pause()
            }
            player = nil
            loadedURL = nil
            statsHost?.view.removeFromSuperview()
            statsHost = nil
        }

        private func markerGroups() -> [AVNavigationMarkersGroup] {
            let markers: [AVTimedMetadataGroup] = intervals.map { interval in
                let start = CMTime(seconds: interval.startTime, preferredTimescale: 600)
                let duration = CMTime(seconds: max(0.5, interval.endTime - interval.startTime), preferredTimescale: 600)
                let titleItem = AVMutableMetadataItem()
                titleItem.identifier = .commonIdentifierTitle
                titleItem.value = interval.title as NSString
                titleItem.extendedLanguageTag = "und"
                return AVTimedMetadataGroup(items: [titleItem], timeRange: CMTimeRange(start: start, duration: duration))
            }
            guard !markers.isEmpty else { return [] }
            return [AVNavigationMarkersGroup(title: "Moves", timedNavigationMarkers: markers)]
        }

        private func publishNowPlaying(player: AVPlayer, seconds: Double) {
            var info: [String: Any] = [
                MPMediaItemPropertyTitle: title,
                MPNowPlayingInfoPropertyElapsedPlaybackTime: seconds,
                MPNowPlayingInfoPropertyPlaybackRate: player.rate,
            ]
            if let duration = player.currentItem?.duration.seconds, duration.isFinite, duration > 0 {
                info[MPMediaItemPropertyPlaybackDuration] = duration
            }
            MPNowPlayingInfoCenter.default().nowPlayingInfo = info
        }
    }
}

struct WorkoutPlaybackStage: View {
    let video: WorkoutVideo
    @Bindable var auth: AuthStore
    var startSeconds: Int = 0
    var hold: YouTubeHold? = nil
    var onTime: ((Double) -> Void)? = nil
    var liveStats: LiveWorkoutStats? = nil

    @State private var playback: WorkoutPlayback?
    @State private var errorMessage: String?
    @State private var loading = false

    var body: some View {
        Group {
            if video.isLocked {
                lockedCard
            } else if video.isStream {
                streamBody
            } else if let vid = YouTubeID.parse(video.videoUrl) {
                YouTubeEmbed(videoId: vid, startSeconds: startSeconds, hold: hold)
            } else {
                Text("This workout is not playable yet.")
                    .font(.caption)
                    .foregroundStyle(HTTheme.muted)
                    .frame(maxWidth: .infinity, minHeight: 160)
            }
        }
        .task(id: "\(video.id)-\(auth.sessionEpoch)-\(video.locked ?? false)") {
            await loadStreamIfNeeded()
        }
    }

    private var lockedCard: some View {
        VStack(spacing: 8) {
            Image(systemName: "lock.fill")
                .font(.title2)
                .foregroundStyle(HTTheme.gold)
            Text("Members workout")
                .font(.headline)
                .foregroundStyle(HTTheme.forest)
            Text(auth.isSignedIn
                 ? "Full follow-along videos are included with an active or completed program."
                 : "Sign in with a program membership to watch this workout.")
                .font(.caption)
                .foregroundStyle(HTTheme.muted)
                .multilineTextAlignment(.center)
        }
        .padding(20)
        .frame(maxWidth: .infinity, minHeight: 180)
        .background(Color.white)
    }

    @ViewBuilder
    private var streamBody: some View {
        if loading {
            ProgressView("Loading workout…")
                .frame(maxWidth: .infinity, minHeight: 180)
        } else if let errorMessage {
            Text(errorMessage)
                .font(.caption)
                .foregroundStyle(.red)
                .padding()
                .frame(maxWidth: .infinity, minHeight: 160)
        } else if let raw = playback?.playbackUrl, let url = URL(string: raw) {
            StreamWorkoutPlayer(
                playbackURL: url,
                title: video.title,
                videoId: video.id,
                userId: auth.user?.id ?? 0,
                intervals: video.intervals,
                startSeconds: Double(startSeconds),
                onTime: onTime,
                liveStats: liveStats
            )
        } else {
            Color.black.opacity(0.08)
                .frame(minHeight: 180)
        }
    }

    private func loadStreamIfNeeded() async {
        guard video.isStream, !video.isLocked else { return }
        loading = true
        errorMessage = nil
        defer { loading = false }
        do {
            let result: WorkoutPlayback = try await auth.client.query(
                "fitness.getPlaybackUrl",
                input: WorkoutPlaybackInput(id: video.id)
            )
            playback = result
            scheduleRefresh(expiresAt: result.expiresAt)
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    private func scheduleRefresh(expiresAt: String?) {
        guard let expiresAt, let date = Self.parseISO8601(expiresAt) else { return }
        let delay = max(30, date.timeIntervalSinceNow - 5 * 60)
        Task {
            try? await Task.sleep(for: .seconds(delay))
            await loadStreamIfNeeded()
        }
    }

    private static func parseISO8601(_ raw: String) -> Date? {
        let withFraction = ISO8601DateFormatter()
        withFraction.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = withFraction.date(from: raw) { return date }
        let plain = ISO8601DateFormatter()
        plain.formatOptions = [.withInternetDateTime]
        return plain.date(from: raw)
    }
}
