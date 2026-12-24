import Foundation

struct WorkoutInterval: Codable, Hashable, Identifiable {
    var startTime: Double
    var endTime: Double
    var title: String
    var description: String?
    var id: String { "\(startTime)-\(title)" }

    var durationSeconds: Double { max(0.5, endTime - startTime) }
}

struct WorkoutVideo: Codable, Identifiable, Hashable {
    var id: Int
    var title: String
    var description: String?
    var videoUrl: String
    var category: String?
    var intervalsJson: String?
    var durationSeconds: Int?
    var thumbnailUrl: String?
    var playbackKind: String?
    var locked: Bool?
    var streamReady: Bool?

    var isStream: Bool { playbackKind == "stream" }
    var isLocked: Bool { locked == true }
    var isYouTube: Bool { playbackKind != "stream" }

    var intervals: [WorkoutInterval] {
        Self.parseIntervals(intervalsJson)
    }

    static func parseIntervals(_ raw: String?) -> [WorkoutInterval] {
        guard let raw, let data = raw.data(using: .utf8),
              let parsed = try? JSONDecoder().decode([WorkoutInterval].self, from: data)
        else { return [] }
        return parsed.sorted { $0.startTime < $1.startTime }
    }
}

struct WorkoutPlayback: Codable, Hashable {
    var kind: String
    var videoUrl: String?
    var playbackUrl: String?
    var iframeUrl: String?
    var expiresAt: String?
    var intervalsJson: String?
}

struct WorkoutPlaybackInput: Encodable {
    let id: Int
}

struct AuthUser: Codable, Equatable {
    let id: Int
    let name: String?
    let email: String?
    let role: String?
}

struct AuthResponse: Decodable {
    let success: Bool?
    let sessionToken: String?
    let user: AuthUser?
}

enum DemoWorkout {
    static let videoId = -1
    static let sampleHLS = URL(string: "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8")!

    static let intervals: [WorkoutInterval] = [
        WorkoutInterval(startTime: 0, endTime: 45, title: "Arrive", description: "Settle in and find your breath."),
        WorkoutInterval(startTime: 45, endTime: 120, title: "Warm up", description: "Easy marching and shoulder rolls."),
        WorkoutInterval(startTime: 120, endTime: 210, title: "Steady strength", description: "Squat to stand, then a gentle hinge."),
        WorkoutInterval(startTime: 210, endTime: 300, title: "Strong burst", description: "A little more pace, still kind."),
        WorkoutInterval(startTime: 300, endTime: 390, title: "Cool down", description: "Slow the breath and lengthen."),
    ]

    static var video: WorkoutVideo {
        let encoded = (try? String(data: JSONEncoder().encode(intervals), encoding: .utf8)) ?? "[]"
        return WorkoutVideo(
            id: videoId,
            title: "Preview follow-along",
            description: "Demo chapters, countdown, and Watch stats. No membership or uploaded video required.",
            videoUrl: sampleHLS.absoluteString,
            category: "Preview",
            intervalsJson: encoded,
            durationSeconds: 390,
            thumbnailUrl: nil,
            playbackKind: "stream",
            locked: false,
            streamReady: true
        )
    }
}
