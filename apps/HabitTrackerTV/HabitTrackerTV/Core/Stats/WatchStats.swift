import Foundation
import Observation

/// Live Watch stats relayed from the iPhone app over `_mbr-workout._tcp`.
/// Packets are newline-delimited JSON. The iPhone sender can land in a later PR.
struct WatchStatsPacket: Codable, Hashable {
    var v: Int?
    var heartRate: Int?
    var effort: String?
    var calories: Int?
    var elapsedSeconds: Double?
    var updatedAt: String?

    var resolvedEffort: WorkoutEffort {
        WorkoutEffort.parse(effort) ?? WorkoutEffort.from(heartRate: heartRate)
    }
}

@MainActor
@Observable
final class WatchStatsStore {
    var latest: WatchStatsPacket?
    var isStreaming = false
    var sourceLabel = "Waiting for Watch"
    var lastReceivedAt: Date?

    private var staleTask: Task<Void, Never>?

    func apply(_ packet: WatchStatsPacket, source: String) {
        latest = packet
        isStreaming = true
        sourceLabel = source
        lastReceivedAt = Date()
        staleTask?.cancel()
        staleTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(8))
            guard !Task.isCancelled else { return }
            // Keep the last packet on screen; only mark the stream as idle.
            self?.isStreaming = false
        }
    }

    func reset() {
        staleTask?.cancel()
        latest = nil
        isStreaming = false
        sourceLabel = "Waiting for Watch"
        lastReceivedAt = nil
    }
}
