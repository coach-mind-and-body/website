import AVFoundation
import AVKit
import Foundation
import Observation

@MainActor
@Observable
final class PlaybackSession {
    var currentSeconds: Double = 0
    var durationSeconds: Double = 0
    var isPlaying = false
    var errorMessage: String?
    var playbackURL: URL?
    var intervals: [WorkoutInterval] = []
    var title = ""

    var currentInterval: WorkoutInterval? {
        WorkoutClock.currentInterval(in: intervals, at: currentSeconds)
    }

    var remainingSeconds: Double {
        WorkoutClock.remaining(in: currentInterval, at: currentSeconds)
    }

    func tick(seconds: Double, duration: Double, playing: Bool) {
        if seconds.isFinite { currentSeconds = seconds }
        if duration.isFinite, duration > 0 { durationSeconds = duration }
        isPlaying = playing
    }
}

enum WorkoutAudioSession {
    static func activate() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .moviePlayback)
        try? session.setActive(true)
    }
}

enum NavigationMarkers {
    static func groups(from intervals: [WorkoutInterval]) -> [AVNavigationMarkersGroup] {
        let markers: [AVTimedMetadataGroup] = intervals.map { interval in
            let start = CMTime(seconds: interval.startTime, preferredTimescale: 600)
            let duration = CMTime(seconds: interval.durationSeconds, preferredTimescale: 600)
            let titleItem = AVMutableMetadataItem()
            titleItem.identifier = .commonIdentifierTitle
            titleItem.value = interval.title as NSString
            titleItem.extendedLanguageTag = "und"
            return AVTimedMetadataGroup(items: [titleItem], timeRange: CMTimeRange(start: start, duration: duration))
        }
        guard !markers.isEmpty else { return [] }
        return [AVNavigationMarkersGroup(title: "Moves", timedNavigationMarkers: markers)]
    }
}
