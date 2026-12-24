import AVFoundation
import AVKit
import SwiftUI
import UIKit

struct TVPlayerController: UIViewControllerRepresentable {
    let playbackURL: URL
    let title: String
    let intervals: [WorkoutInterval]
    var startSeconds: Double = 0
    var overlay: WorkoutOverlayView
    var onTime: (Double, Double, Bool) -> Void
    var onEnded: () -> Void

    func makeCoordinator() -> Coordinator {
        Coordinator(title: title, intervals: intervals, onTime: onTime, onEnded: onEnded)
    }

    func makeUIViewController(context: Context) -> AVPlayerViewController {
        WorkoutAudioSession.activate()
        let controller = AVPlayerViewController()
        controller.showsPlaybackControls = true
        controller.videoGravity = .resizeAspect
        context.coordinator.attach(to: controller, url: playbackURL, startSeconds: startSeconds, overlay: overlay)
        return controller
    }

    func updateUIViewController(_ controller: AVPlayerViewController, context: Context) {
        context.coordinator.onTime = onTime
        context.coordinator.onEnded = onEnded
        context.coordinator.updateOverlay(overlay, on: controller)
        if context.coordinator.loadedURL != playbackURL {
            let resume = context.coordinator.player?.currentTime().seconds ?? startSeconds
            context.coordinator.attach(to: controller, url: playbackURL, startSeconds: resume, overlay: overlay)
        }
    }

    static func dismantleUIViewController(_ controller: AVPlayerViewController, coordinator: Coordinator) {
        coordinator.tearDown()
        controller.player = nil
    }

    final class Coordinator: NSObject {
        let title: String
        let intervals: [WorkoutInterval]
        var onTime: (Double, Double, Bool) -> Void
        var onEnded: () -> Void
        var player: AVPlayer?
        var loadedURL: URL?
        private var timeObserver: Any?
        private var endObserver: NSObjectProtocol?
        private var overlayHost: UIHostingController<WorkoutOverlayView>?

        init(
            title: String,
            intervals: [WorkoutInterval],
            onTime: @escaping (Double, Double, Bool) -> Void,
            onEnded: @escaping () -> Void
        ) {
            self.title = title
            self.intervals = intervals
            self.onTime = onTime
            self.onEnded = onEnded
        }

        func attach(to controller: AVPlayerViewController, url: URL, startSeconds: Double, overlay: WorkoutOverlayView) {
            tearDown(keepingOverlay: true)
            loadedURL = url
            let item = AVPlayerItem(url: url)
            item.navigationMarkerGroups = NavigationMarkers.groups(from: intervals)
            item.externalMetadata = titleMetadata()
            let player = AVPlayer(playerItem: item)
            self.player = player
            controller.player = player
            installOverlay(overlay, on: controller)

            if startSeconds > 1 {
                player.seek(to: CMTime(seconds: startSeconds, preferredTimescale: 600))
            }

            timeObserver = player.addPeriodicTimeObserver(
                forInterval: CMTime(seconds: 0.25, preferredTimescale: 600),
                queue: .main
            ) { [weak self] time in
                guard let self else { return }
                let seconds = time.seconds
                let duration = player.currentItem?.duration.seconds ?? 0
                self.onTime(seconds, duration, player.rate > 0)
            }

            endObserver = NotificationCenter.default.addObserver(
                forName: .AVPlayerItemDidPlayToEndTime,
                object: item,
                queue: .main
            ) { [weak self] _ in
                self?.onEnded()
            }

            player.play()
        }

        func updateOverlay(_ overlay: WorkoutOverlayView, on controller: AVPlayerViewController) {
            if let overlayHost {
                overlayHost.rootView = overlay
            } else {
                installOverlay(overlay, on: controller)
            }
        }

        func tearDown(keepingOverlay: Bool = false) {
            if let timeObserver, let player {
                player.removeTimeObserver(timeObserver)
            }
            timeObserver = nil
            if let endObserver {
                NotificationCenter.default.removeObserver(endObserver)
            }
            endObserver = nil
            player?.pause()
            player = nil
            loadedURL = nil
            if !keepingOverlay {
                overlayHost?.willMove(toParent: nil)
                overlayHost?.view.removeFromSuperview()
                overlayHost?.removeFromParent()
                overlayHost = nil
            }
        }

        private func installOverlay(_ overlay: WorkoutOverlayView, on controller: AVPlayerViewController) {
            overlayHost?.willMove(toParent: nil)
            overlayHost?.view.removeFromSuperview()
            overlayHost?.removeFromParent()
            let host = UIHostingController(rootView: overlay)
            host.view.backgroundColor = .clear
            host.view.isUserInteractionEnabled = false
            guard let container = controller.contentOverlayView else { return }
            controller.addChild(host)
            host.view.translatesAutoresizingMaskIntoConstraints = false
            container.addSubview(host.view)
            NSLayoutConstraint.activate([
                host.view.leadingAnchor.constraint(equalTo: container.leadingAnchor),
                host.view.trailingAnchor.constraint(equalTo: container.trailingAnchor),
                host.view.topAnchor.constraint(equalTo: container.topAnchor),
                host.view.bottomAnchor.constraint(equalTo: container.bottomAnchor),
            ])
            host.didMove(toParent: controller)
            overlayHost = host
        }

        private func titleMetadata() -> [AVMetadataItem] {
            let item = AVMutableMetadataItem()
            item.identifier = .commonIdentifierTitle
            item.value = title as NSString
            item.extendedLanguageTag = "und"
            return [item]
        }
    }
}
