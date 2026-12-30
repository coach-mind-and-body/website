import SwiftUI

enum LiveWorkoutPalette {
    static let easy = Color(red: 140 / 255, green: 184 / 255, blue: 140 / 255)
    static let steady = Color(red: 201 / 255, green: 169 / 255, blue: 110 / 255)
    static let strong = Color(red: 230 / 255, green: 115 / 255, blue: 122 / 255)

    static func effort(_ zone: EffortZone?) -> Color {
        switch zone {
        case .easy: return easy
        case .steady: return steady
        case .strong: return strong
        case nil: return HTTheme.muted
        }
    }
}

/// Portrait row under the player: heart rate + effort, calories, elapsed time.
struct PortraitLiveStatsRow: View {
    var stats: LiveWorkoutStats
    var note: String? = nil

    var body: some View {
        VStack(spacing: 6) {
            HStack(spacing: 12) {
                statBlock(
                    title: stats.effort?.word ?? "Heart",
                    value: stats.heartRateLabel,
                    unit: "bpm",
                    valueColor: LiveWorkoutPalette.effort(stats.effort)
                )
                statBlock(title: "Cal", value: stats.caloriesLabel, unit: "", valueColor: HTTheme.forest)
                statBlock(title: "Time", value: stats.elapsedLabel, unit: "", valueColor: HTTheme.forest)
            }
            if let note, !note.isEmpty {
                Text(note)
                    .font(.caption2)
                    .foregroundStyle(HTTheme.muted)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .frame(maxWidth: .infinity)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .stroke(HTTheme.roseBorder, lineWidth: 1)
        )
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityText)
    }

    private var accessibilityText: String {
        let effort = stats.effort?.word ?? "Heart rate"
        let base = "\(effort) \(stats.heartRateLabel) bpm, \(stats.caloriesLabel) calories, \(stats.elapsedLabel)"
        if let note, !note.isEmpty { return "\(base), \(note)" }
        return base
    }

    private func statBlock(title: String, value: String, unit: String, valueColor: Color) -> some View {
        VStack(spacing: 2) {
            Text(title.uppercased())
                .font(.caption2.weight(.bold))
                .foregroundStyle(HTTheme.muted)
                .lineLimit(1)
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(value)
                    .font(.title3.weight(.bold))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .foregroundStyle(valueColor)
                if !unit.isEmpty {
                    Text(unit)
                        .font(.caption2)
                        .foregroundStyle(HTTheme.muted)
                }
            }
        }
        .frame(maxWidth: .infinity)
    }
}

/// Slim trailing stack for fullscreen landscape. Stays visible; does not auto-fade.
struct LandscapeLiveStatsStack: View {
    var stats: LiveWorkoutStats

    var body: some View {
        VStack(alignment: .trailing, spacing: 10) {
            landscapeLine(stats.heartRateLabel, caption: stats.effort?.word ?? "bpm", color: LiveWorkoutPalette.effort(stats.effort))
            landscapeLine(stats.caloriesLabel, caption: "Cal", color: .white)
            landscapeLine(stats.elapsedLabel, caption: "Time", color: .white)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 12)
        .background(.black.opacity(0.38))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .allowsHitTesting(false)
        .accessibilityElement(children: .combine)
    }

    private func landscapeLine(_ value: String, caption: String, color: Color) -> some View {
        VStack(alignment: .trailing, spacing: 1) {
            Text(value)
                .font(.headline.weight(.bold))
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.55)
                .foregroundStyle(color)
            Text(caption)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
        }
    }
}
