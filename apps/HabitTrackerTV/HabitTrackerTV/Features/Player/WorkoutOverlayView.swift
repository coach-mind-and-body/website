import SwiftUI

struct WorkoutOverlayView: View {
    var chapterTitle: String
    var remainingSeconds: Double
    var elapsedSeconds: Double
    var stats: WatchStatsPacket?
    var statsVisible: Bool
    var demoMode: Bool

    var body: some View {
        ZStack {
            VStack {
                Spacer()
                chapterBar
            }
            HStack {
                Spacer()
                if statsVisible, let stats {
                    statsStack(stats)
                        .padding(.trailing, 56)
                        .padding(.top, 80)
                }
            }
        }
        .padding(.bottom, 48)
        .allowsHitTesting(false)
    }

    private var chapterBar: some View {
        HStack(alignment: .center, spacing: 28) {
            VStack(alignment: .leading, spacing: 6) {
                #if DEBUG
                Text(demoMode ? "PREVIEW" : "NOW")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(MBRTheme.gold)
                #else
                Text("NOW")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(MBRTheme.gold)
                #endif
                Text(chapterTitle)
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(MBRTheme.cream)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            Spacer(minLength: 24)
            Text(WorkoutClock.label(remainingSeconds))
                .font(.system(size: 52, weight: .bold, design: .rounded).monospacedDigit())
                .foregroundStyle(MBRTheme.gold)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .fixedSize(horizontal: true, vertical: false)
                .layoutPriority(1)
        }
        .padding(.horizontal, 36)
        .padding(.vertical, 22)
        .background(.ultraThinMaterial.opacity(0.92))
        .background(MBRTheme.forest.opacity(0.72))
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .padding(.horizontal, 64)
    }

    private func statsStack(_ stats: WatchStatsPacket) -> some View {
        let effort = stats.resolvedEffort
        return VStack(alignment: .trailing, spacing: 16) {
            statBlock(
                label: "HEART",
                value: stats.heartRate.map { "\($0)" } ?? "—",
                detail: effort.word,
                accent: effort.color
            )
            statBlock(
                label: "CAL",
                value: stats.calories.map { "\($0)" } ?? "—",
                detail: "active",
                accent: MBRTheme.gold
            )
            statBlock(
                label: "TIME",
                value: WorkoutClock.label(stats.elapsedSeconds ?? elapsedSeconds),
                detail: "elapsed",
                accent: MBRTheme.cream
            )
        }
        .padding(22)
        .background(MBRTheme.forest.opacity(0.55))
        .background(.ultraThinMaterial.opacity(0.7))
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
    }

    private func statBlock(label: String, value: String, detail: String, accent: Color) -> some View {
        VStack(alignment: .trailing, spacing: 2) {
            Text(label)
                .font(.caption.weight(.bold))
                .foregroundStyle(MBRTheme.gold)
            Text(value)
                .font(.system(size: 40, weight: .bold, design: .rounded).monospacedDigit())
                .foregroundStyle(accent)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            Text(detail)
                .font(.caption.weight(.semibold))
                .foregroundStyle(MBRTheme.cream.opacity(0.86))
                .lineLimit(1)
        }
    }
}
