import SwiftUI

struct WatchRootView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        Group {
            switch manager.phase {
            case .paused:
                WatchPausedView(manager: manager)
            case .running, .starting, .recovering, .disconnected, .ending:
                WatchLiveView(manager: manager)
            default:
                WatchIdleView(manager: manager)
            }
        }
        .background(WatchTheme.cream.ignoresSafeArea())
    }
}

struct WatchIdleView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        VStack(spacing: 8) {
            Text("Mind & Body Reset")
                .font(.headline)
                .foregroundStyle(WatchTheme.forest)
                .multilineTextAlignment(.center)
            Button("Start workout") {
                manager.startFromWatch()
            }
            .tint(WatchTheme.gold)
            .font(.caption.weight(.semibold))
            Text("Or start on iPhone.")
                .font(.caption2)
                .foregroundStyle(WatchTheme.muted)
                .multilineTextAlignment(.center)
            if let status = manager.statusMessage {
                Text(status)
                    .font(.caption2)
                    .foregroundStyle(WatchTheme.gold)
                    .multilineTextAlignment(.center)
            }
        }
        .padding(8)
    }
}

struct WatchLiveView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        VStack(spacing: 6) {
            Text(manager.elapsedLabel)
                .font(.system(size: 28, weight: .semibold, design: .rounded))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .foregroundStyle(WatchTheme.forest)

            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(heartRateText)
                    .font(.title3.weight(.bold))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .foregroundStyle(WatchTheme.forest)
                Text("bpm")
                    .font(.caption2)
                    .foregroundStyle(WatchTheme.muted)
            }

            Text(manager.effort?.word ?? "—")
                .font(.caption.weight(.semibold))
                .foregroundStyle(WatchTheme.effortColor(manager.effort))

            Text("\(Int(manager.activeCalories.rounded())) Cal")
                .font(.caption)
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .foregroundStyle(WatchTheme.muted)

            HStack(spacing: 8) {
                Button("Pause") { manager.pause() }
                    .tint(WatchTheme.gold)
                Button("End") { manager.end() }
                    .tint(WatchTheme.strong)
            }
            .font(.caption.weight(.semibold))
        }
        .padding(.horizontal, 6)
    }

    private var heartRateText: String {
        guard let hr = manager.heartRate, hr > 0 else { return "—" }
        return "\(Int(hr.rounded()))"
    }
}

struct WatchPausedView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        VStack(spacing: 10) {
            Text("Paused")
                .font(.headline)
                .foregroundStyle(WatchTheme.forest)
            Text(manager.elapsedLabel)
                .font(.title3.weight(.semibold))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .foregroundStyle(WatchTheme.muted)
            Button("Resume") { manager.resume() }
                .tint(WatchTheme.gold)
            Button("End") { manager.end() }
                .tint(WatchTheme.strong)
        }
        .padding(8)
    }
}
