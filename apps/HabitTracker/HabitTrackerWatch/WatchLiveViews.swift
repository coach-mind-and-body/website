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
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(WatchTheme.forest.ignoresSafeArea())
        .preferredColorScheme(.dark)
    }
}

struct WatchIdleView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        GeometryReader { geo in
            let startSize = startButtonSize(in: geo.size)
            VStack(spacing: 0) {
                Text("Mind & Body Reset")
                    .font(.system(size: 13, weight: .medium, design: .rounded))
                    .foregroundStyle(WatchTheme.cream)
                    .multilineTextAlignment(.center)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .padding(.top, 2)

                Spacer(minLength: 6)

                Button {
                    manager.startFromWatch()
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: "play.fill")
                            .font(.system(size: startSize * 0.22, weight: .semibold))
                        Text("Start")
                            .font(.system(size: startSize * 0.18, weight: .semibold, design: .rounded))
                            .minimumScaleFactor(0.7)
                            .lineLimit(1)
                    }
                    .foregroundStyle(WatchTheme.forest)
                    .frame(width: startSize, height: startSize)
                    .background(WatchTheme.gold)
                    .clipShape(Circle())
                    .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Start workout")

                Text("or start on iPhone")
                    .font(.system(size: 12, weight: .medium, design: .rounded))
                    .foregroundStyle(WatchTheme.creamSoft)
                    .multilineTextAlignment(.center)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .padding(.top, 10)

                if let status = manager.statusMessage {
                    Text(status)
                        .font(.system(size: 11, weight: .regular, design: .rounded))
                        .foregroundStyle(WatchTheme.cream)
                        .multilineTextAlignment(.center)
                        .lineLimit(3)
                        .minimumScaleFactor(0.7)
                        .padding(.top, 6)
                }

                Spacer(minLength: 4)
            }
            .padding(.horizontal, 8)
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    private func startButtonSize(in size: CGSize) -> CGFloat {
        min(max(min(size.width, size.height) * 0.50, 76), 112)
    }
}

struct WatchLiveView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        GeometryReader { geo in
            let compact = geo.size.height < 200
            VStack(spacing: compact ? 3 : 5) {
                Text(manager.elapsedLabel)
                    .font(.system(size: compact ? 30 : 36, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
                    .foregroundStyle(WatchTheme.cream)

                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(heartRateText)
                        .font(.system(size: compact ? 20 : 24, weight: .bold, design: .rounded))
                        .monospacedDigit()
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .foregroundStyle(WatchTheme.cream)
                    Text("bpm")
                        .font(.system(size: 12, weight: .medium, design: .rounded))
                        .foregroundStyle(WatchTheme.creamSoft)
                }

                Text(manager.effort?.word ?? "—")
                    .font(.system(size: compact ? 16 : 18, weight: .bold, design: .rounded))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .foregroundStyle(WatchTheme.effortColor(manager.effort))

                Text("\(Int(manager.activeCalories.rounded())) Cal")
                    .font(.system(size: compact ? 13 : 15, weight: .medium, design: .rounded))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .foregroundStyle(WatchTheme.gold)

                Spacer(minLength: 4)

                HStack(spacing: 8) {
                    WatchActionButton(
                        title: "Pause",
                        fill: WatchTheme.goldTint,
                        label: WatchTheme.cream,
                        action: { manager.pause() }
                    )
                    WatchActionButton(
                        title: "End",
                        fill: WatchTheme.strongTint,
                        label: WatchTheme.cream,
                        action: { manager.end() }
                    )
                }
            }
            .padding(.horizontal, 6)
            .padding(.bottom, 2)
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }

    private var heartRateText: String {
        guard let hr = manager.heartRate, hr > 0 else { return "—" }
        return "\(Int(hr.rounded()))"
    }
}

struct WatchPausedView: View {
    @ObservedObject var manager: WatchWorkoutManager

    var body: some View {
        GeometryReader { geo in
            let compact = geo.size.height < 200
            VStack(spacing: compact ? 6 : 8) {
                Text("Paused")
                    .font(.system(size: 14, weight: .semibold, design: .rounded))
                    .foregroundStyle(WatchTheme.cream)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)

                Text(manager.elapsedLabel)
                    .font(.system(size: compact ? 28 : 34, weight: .semibold, design: .rounded))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
                    .foregroundStyle(WatchTheme.cream)

                Spacer(minLength: 4)

                WatchActionButton(
                    title: "Resume",
                    fill: WatchTheme.goldTint,
                    label: WatchTheme.cream,
                    action: { manager.resume() }
                )
                WatchActionButton(
                    title: "End",
                    fill: WatchTheme.strongTint,
                    label: WatchTheme.cream,
                    action: { manager.end() }
                )
            }
            .padding(.horizontal, 8)
            .padding(.bottom, 2)
            .frame(width: geo.size.width, height: geo.size.height)
        }
    }
}

private struct WatchActionButton: View {
    let title: String
    let fill: Color
    let label: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 16, weight: .semibold, design: .rounded))
                .foregroundStyle(label)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: 38)
                .background(fill)
                .clipShape(Capsule())
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
    }
}
