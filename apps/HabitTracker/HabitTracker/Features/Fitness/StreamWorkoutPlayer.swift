import AVFoundation
import AVKit
import Combine
import MediaPlayer
import SwiftUI
import UIKit

#if canImport(GoogleCast)
import GoogleCast
#endif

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

enum WorkoutChapterClock {
    static func current(in intervals: [WorkoutInterval], seconds: Double) -> WorkoutInterval? {
        intervals.first { seconds >= $0.startTime && seconds < $0.endTime }
    }

    static func remaining(for interval: WorkoutInterval?, seconds: Double) -> Int {
        guard let interval else { return 0 }
        return max(0, Int(ceil(interval.endTime - seconds)))
    }

    static func label(_ seconds: Int) -> String {
        String(format: "%d:%02d", seconds / 60, seconds % 60)
    }
}

/// Cast is optional until the Google Cast package is added in Xcode.
@MainActor
final class WorkoutCastManager: NSObject, ObservableObject {
    static let shared = WorkoutCastManager()
    static let namespace = "urn:x-cast:com.mindandbodyreset.workout"

    @Published var isAvailable = false
    @Published var isConnected = false
    private var loadedURL: URL?

    static func configureIfAvailable() {
        #if canImport(GoogleCast)
        let criteria = GCKDiscoveryCriteria(applicationID: AppConfig.castReceiverAppId)
        let options = GCKCastOptions(discoveryCriteria: criteria)
        GCKCastContext.setSharedInstanceWith(options)
        shared.startObserving()
        #endif
    }

    func startObserving() {
        #if canImport(GoogleCast)
        GCKCastContext.sharedInstance().sessionManager.add(self)
        refresh()
        #endif
    }

    func refresh() {
        #if canImport(GoogleCast)
        let state = GCKCastContext.sharedInstance().castState
        isAvailable = state != .noDevicesAvailable
        isConnected = GCKCastContext.sharedInstance().sessionManager.hasConnectedCastSession()
        #else
        isAvailable = false
        isConnected = false
        #endif
    }

    func clearLoadedURL() {
        loadedURL = nil
    }

    func castWorkout(url: URL, title: String, intervals: [WorkoutInterval], startSeconds: Double) {
        #if canImport(GoogleCast)
        guard let session = GCKCastContext.sharedInstance().sessionManager.currentCastSession else { return }
        if loadedURL == url {
            sendChapters(session: session, title: title, intervals: intervals)
            return
        }
        let metadata = GCKMediaMetadata(metadataType: .movie)
        metadata.setString(title, forKey: kGCKMetadataKeyTitle)
        let builder = GCKMediaInformationBuilder(contentURL: url)
        builder.contentType = "application/x-mpegURL"
        builder.streamType = .buffered
        builder.metadata = metadata
        let options = GCKMediaLoadOptions()
        options.playPosition = startSeconds
        session.remoteMediaClient?.loadMedia(builder.build(), with: options)
        sendChapters(session: session, title: title, intervals: intervals)
        loadedURL = url
        isConnected = true
        #endif
    }

    #if canImport(GoogleCast)
    private func sendChapters(session: GCKCastSession, title: String, intervals: [WorkoutInterval]) {
        let payload: [String: Any] = [
            "type": "workout",
            "title": title,
            "intervals": intervals.map {
                [
                    "startTime": $0.startTime,
                    "endTime": $0.endTime,
                    "title": $0.title,
                    "description": $0.description ?? "",
                ]
            },
        ]
        guard JSONSerialization.isValidJSONObject(payload),
              let data = try? JSONSerialization.data(withJSONObject: payload),
              let text = String(data: data, encoding: .utf8)
        else { return }
        let channel = GCKCastChannel(namespace: Self.namespace)
        session.add(channel)
        channel.sendTextMessage(text, error: nil)
    }
    #endif
}

#if canImport(GoogleCast)
extension WorkoutCastManager: GCKSessionManagerListener {
    nonisolated func sessionManager(_ sessionManager: GCKSessionManager, didStart session: GCKSession) {
        Task { @MainActor in self.refresh() }
    }

    nonisolated func sessionManager(_ sessionManager: GCKSessionManager, didEnd session: GCKSession, withError error: Error?) {
        Task { @MainActor in self.refresh() }
    }
}
#endif

struct WorkoutCastButton: View {
    @ObservedObject private var cast = WorkoutCastManager.shared

    var body: some View {
        Group {
            if cast.isAvailable {
                #if canImport(GoogleCast)
                WorkoutCastUIButton()
                    .frame(width: 28, height: 28)
                #else
                Image(systemName: "tv")
                    .foregroundStyle(.white)
                #endif
            }
        }
        .accessibilityLabel("Cast workout")
        .onAppear { cast.refresh() }
    }
}

#if canImport(GoogleCast)
private struct WorkoutCastUIButton: UIViewRepresentable {
    func makeUIView(context: Context) -> GCKUICastButton {
        let button = GCKUICastButton(frame: CGRect(x: 0, y: 0, width: 28, height: 28))
        button.tintColor = .white
        return button
    }

    func updateUIView(_ uiView: GCKUICastButton, context: Context) {}
}
#endif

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
        controller.delegate = context.coordinator
        context.coordinator.liveStats = liveStats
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
        context.coordinator.liveStats = liveStats
        context.coordinator.installStatsOverlay(on: controller, stats: liveStats)
        context.coordinator.refreshOverlay()
        if WorkoutCastManager.shared.isConnected {
            context.coordinator.player?.pause()
            WorkoutCastManager.shared.castWorkout(
                url: playbackURL,
                title: title,
                intervals: intervals,
                startSeconds: context.coordinator.player?.currentTime().seconds ?? startSeconds
            )
        } else {
            WorkoutCastManager.shared.clearLoadedURL()
        }
    }

    static func dismantleUIViewController(_ controller: AVPlayerViewController, coordinator: Coordinator) {
        coordinator.tearDown()
        controller.player = nil
    }

    final class Coordinator: NSObject, AVPlayerViewControllerDelegate {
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
        var liveStats: LiveWorkoutStats?
        private weak var controller: AVPlayerViewController?
        private var fullscreen = false
        private let overlay = WorkoutChapterOverlayView()

        init(title: String, videoId: Int, userId: Int, intervals: [WorkoutInterval], onTime: ((Double) -> Void)?) {
            self.title = title
            self.videoId = videoId
            self.userId = userId
            self.intervals = intervals
            self.onTime = onTime
        }

        func attach(to controller: AVPlayerViewController, url: URL, startSeconds: Double) {
            tearDown()
            self.controller = controller
            loadedURL = url
            let item = AVPlayerItem(url: url)
            #if os(tvOS)
            item.navigationMarkerGroups = markerGroups()
            #endif
            let player = AVPlayer(playerItem: item)
            player.allowsExternalPlayback = true
            player.usesExternalPlaybackWhileExternalScreenIsActive = true
            self.player = player
            controller.player = player
            installOverlay(on: controller)

            let resume = startSeconds > 0 ? startSeconds : WorkoutResumeStore.load(userId: userId, videoId: videoId)
            if resume > 1 {
                player.seek(to: CMTime(seconds: resume, preferredTimescale: 600))
            }

            timeObserver = player.addPeriodicTimeObserver(
                forInterval: CMTime(seconds: 0.25, preferredTimescale: 600),
                queue: .main
            ) { [weak self] time in
                guard let self else { return }
                let seconds = time.seconds
                guard seconds.isFinite else { return }
                WorkoutResumeStore.save(userId: self.userId, videoId: self.videoId, seconds: seconds)
                self.publishNowPlaying(player: player, seconds: seconds)
                self.onTime?(seconds)
                self.refreshOverlay(seconds: seconds)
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
            refreshOverlay(seconds: resume)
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
            overlay.removeFromSuperview()
            player = nil
            loadedURL = nil
            statsHost?.view.removeFromSuperview()
            statsHost = nil
        }

        func refreshOverlay(seconds: Double? = nil) {
            let current = seconds ?? player?.currentTime().seconds ?? 0
            let landscape = (controller?.view.bounds.width ?? 0) > (controller?.view.bounds.height ?? 0)
            let show = fullscreen && landscape && !intervals.isEmpty
            overlay.isHidden = !show
            guard show else { return }
            let chapter = WorkoutChapterClock.current(in: intervals, seconds: current)
            overlay.update(
                title: chapter?.title ?? title,
                countdown: WorkoutChapterClock.label(WorkoutChapterClock.remaining(for: chapter, seconds: current))
            )
        }

        func playerViewController(
            _ playerViewController: AVPlayerViewController,
            willBeginFullScreenPresentationWithAnimationCoordinator coordinator: UIViewControllerTransitionCoordinator
        ) {
            fullscreen = true
            coordinator.animate(alongsideTransition: { _ in
                self.refreshOverlay()
                if let controller = self.controller {
                    self.installStatsOverlay(on: controller, stats: self.liveStats)
                }
            })
        }

        func playerViewController(
            _ playerViewController: AVPlayerViewController,
            willEndFullScreenPresentationWithAnimationCoordinator coordinator: UIViewControllerTransitionCoordinator
        ) {
            coordinator.animate(alongsideTransition: { _ in
                self.fullscreen = false
                self.overlay.isHidden = true
                if let controller = self.controller {
                    self.installStatsOverlay(on: controller, stats: self.liveStats)
                }
            })
        }

        private func installOverlay(on controller: AVPlayerViewController) {
            guard let host = controller.contentOverlayView else { return }
            overlay.translatesAutoresizingMaskIntoConstraints = false
            overlay.isUserInteractionEnabled = false
            overlay.isHidden = true
            if overlay.superview !== host {
                overlay.removeFromSuperview()
                host.addSubview(overlay)
                NSLayoutConstraint.activate([
                    overlay.leadingAnchor.constraint(equalTo: host.leadingAnchor),
                    overlay.trailingAnchor.constraint(equalTo: host.trailingAnchor),
                    overlay.bottomAnchor.constraint(equalTo: host.bottomAnchor),
                    overlay.heightAnchor.constraint(equalToConstant: 92),
                ])
            }
        }

        #if os(tvOS)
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
        #endif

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

final class WorkoutChapterOverlayView: UIView {
    private let gradient = CAGradientLayer()
    private let kicker = UILabel()
    private let titleLabel = UILabel()
    private let timerLabel = UILabel()

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        gradient.colors = [
            UIColor(red: 45 / 255, green: 59 / 255, blue: 45 / 255, alpha: 0).cgColor,
            UIColor(red: 45 / 255, green: 59 / 255, blue: 45 / 255, alpha: 0.92).cgColor,
        ]
        layer.addSublayer(gradient)

        kicker.text = "NOW"
        kicker.font = .systemFont(ofSize: 11, weight: .bold)
        kicker.textColor = UIColor(red: 201 / 255, green: 169 / 255, blue: 110 / 255, alpha: 1)

        titleLabel.font = .systemFont(ofSize: 22, weight: .semibold)
        titleLabel.textColor = UIColor(red: 250 / 255, green: 245 / 255, blue: 245 / 255, alpha: 1)
        titleLabel.numberOfLines = 1
        titleLabel.adjustsFontSizeToFitWidth = true
        titleLabel.minimumScaleFactor = 0.7
        titleLabel.lineBreakMode = .byTruncatingTail

        timerLabel.font = .monospacedDigitSystemFont(ofSize: 28, weight: .bold)
        timerLabel.textColor = UIColor(red: 250 / 255, green: 245 / 255, blue: 245 / 255, alpha: 1)
        timerLabel.setContentCompressionResistancePriority(.required, for: .horizontal)

        let copy = UIStackView(arrangedSubviews: [kicker, titleLabel])
        copy.axis = .vertical
        copy.spacing = 2

        let row = UIStackView(arrangedSubviews: [copy, timerLabel])
        row.axis = .horizontal
        row.alignment = .center
        row.spacing = 16
        row.translatesAutoresizingMaskIntoConstraints = false
        addSubview(row)
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 24),
            row.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -24),
            row.bottomAnchor.constraint(equalTo: safeAreaLayoutGuide.bottomAnchor, constant: -16),
        ])
    }

    required init?(coder: NSCoder) { nil }

    override func layoutSubviews() {
        super.layoutSubviews()
        gradient.frame = bounds
    }

    func update(title: String, countdown: String) {
        titleLabel.text = title
        timerLabel.text = countdown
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
    @ObservedObject private var cast = WorkoutCastManager.shared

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
                 ? "Join 6 Habits in 6 Weeks or a membership to watch this workout. Visit mindandbodyresetcoach.com to get started."
                 : "Sign in, then join 6 Habits in 6 Weeks or a membership to watch this workout.")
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
            VStack(spacing: 0) {
                if cast.isAvailable {
                    HStack {
                        Text(video.title)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        Spacer()
                        WorkoutCastButton()
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(HTTheme.forest)
                }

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
            }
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
