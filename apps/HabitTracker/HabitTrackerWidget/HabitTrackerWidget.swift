import WidgetKit
import SwiftUI

private enum WColor {
    static let forest = Color(red: 48 / 255, green: 89 / 255, blue: 39 / 255)
    static let gold = Color(red: 202 / 255, green: 156 / 255, blue: 78 / 255)
    static let cream = Color(red: 250 / 255, green: 246 / 255, blue: 240 / 255)
    static let coral = Color(red: 196 / 255, green: 122 / 255, blue: 106 / 255)
    static let track = Color(red: 232 / 255, green: 222 / 255, blue: 208 / 255)
    static let muted = Color(red: 107 / 255, green: 122 / 255, blue: 107 / 255)
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> SimpleEntry {
        SimpleEntry(date: Date(), snapshot: previewSnap)
    }

    func getSnapshot(in context: Context, completion: @escaping (SimpleEntry) -> Void) {
        completion(SimpleEntry(date: Date(), snapshot: WidgetSnapshotStore.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SimpleEntry>) -> Void) {
        let snap = WidgetSnapshotStore.load()
        let entry = SimpleEntry(date: Date(), snapshot: snap)
        let next = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date()
        completion(Timeline(entries: [entry], policy: .after(next)))
    }

    private var previewSnap: WidgetSnapshot {
        WidgetSnapshot(
            dateStr: "Today",
            habitsDone: 2,
            habitsTotal: 3,
            proteinGrams: 62,
            proteinGoal: 100,
            nextHabitTitle: "Move your body",
            updatedAt: Date(),
            stepsToday: 4218,
            moveMinutes: 24,
            sleepHours: 7.4,
            calories: 840,
            waterAmount: 48,
            waterGoal: 64,
            waterUnit: "oz",
            latestWorkoutTitle: "Walk 20m",
            latestWorkoutMinutes: 20,
            latestWorkoutDateStr: "Today"
        )
    }
}

struct SimpleEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot
}

struct HabitTrackerWidgetEntryView: View {
    var entry: Provider.Entry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        homeOrLock
            .widgetURL(URL(string: snap.inChallenge ? "habittracker://challenge" : "habittracker://habits"))
    }

    @ViewBuilder
    private var homeOrLock: some View {
        switch family {
        case .accessoryCircular:
            lockCircle
        case .accessoryRectangular:
            lockRect
        case .accessoryInline:
            lockInline
        case .systemSmall:
            small.containerBackground(for: .widget) { WColor.cream }
        default:
            medium.containerBackground(for: .widget) { WColor.cream }
        }
    }

    private var snap: WidgetSnapshot { entry.snapshot }

    private var habitPct: Double {
        min(1, Double(snap.habitsDone) / Double(max(snap.habitsTotal, 1)))
    }

    private var proteinPct: Double {
        min(1, Double(snap.proteinGrams) / Double(max(snap.proteinGoal, 1)))
    }

    private var waterPct: Double {
        min(1, Double(snap.waterAmount) / Double(max(snap.waterGoal, 1)))
    }

    private var liveSoon: Bool {
        guard snap.inChallenge, snap.challengeIsLive, !snap.challengeDone else { return false }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "America/Denver") ?? .current
        let hour = cal.component(.hour, from: entry.date)
        let minute = cal.component(.minute, from: entry.date)
        return hour == 12 || (hour == 13 && minute < 20) || hour == 11
    }

    private var daily3Caption: String {
        snap.habitsTotal == 3 || snap.habitsTotal == 0 ? "Daily 3" : "Today"
    }

    private var small: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(snap.inChallenge ? (liveSoon ? "CLASS" : "DAY \(max(snap.challengeDayN, 1))") : daily3Caption.uppercased())
                .font(.system(size: 10, weight: .bold))
                .foregroundStyle(WColor.gold)
                .tracking(0.6)
            Spacer(minLength: 0)
            if snap.inChallenge {
                Text(liveSoon ? "1:00" : (snap.challengeBeforeStart ? "Soon" : snap.daily3Line))
                    .font(.system(size: 28, weight: .bold, design: .rounded))
                    .foregroundStyle(WColor.forest)
                Text(liveSoon ? "pm Mountain" : (snap.challengeDayTitle.isEmpty ? snap.challengeName : snap.challengeDayTitle))
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(WColor.forest)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
            } else {
                FittingRing(
                    percent: habitPct,
                    center: snap.daily3Line,
                    caption: "done",
                    maxSide: ringMax,
                    tint: habitPct >= 1 ? WColor.forest : WColor.gold
                )
            }
            Spacer(minLength: 2)
            Text(smallMetric)
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(WColor.forest)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private var smallMetric: String {
        if snap.hasWorkoutToday {
            return snap.latestWorkoutMinutes > 0
                ? "\(snap.workoutTitleLine) · \(snap.latestWorkoutMinutes)m"
                : snap.workoutTitleLine
        }
        if let next = snap.nextHabitTitle, !next.isEmpty {
            return next
        }
        return snap.proteinLine
    }

    private var medium: some View {
        HStack(alignment: .center, spacing: 14) {
            if snap.inChallenge {
                VStack(alignment: .leading, spacing: 6) {
                    Text(liveSoon ? "LIVE TODAY" : "DAY \(max(snap.challengeDayN, 1))")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(WColor.gold)
                    Text(snap.challengeDayTitle.isEmpty ? (snap.challengeBeforeStart ? "We start soon" : snap.challengeName) : snap.challengeDayTitle)
                        .font(.system(size: 18, weight: .bold))
                        .foregroundStyle(WColor.forest)
                        .lineLimit(3)
                        .minimumScaleFactor(0.8)
                    Text(liveSoon ? "Join at 1:00 pm Mountain" : (snap.challengeIsLive ? "Class 1:00 pm Mountain" : "Video + recipes in Challenge"))
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundStyle(WColor.forest.opacity(0.8))
                    Spacer(minLength: 4)
                    workoutCard
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            } else {
                FittingRing(
                    percent: habitPct,
                    center: snap.daily3Line,
                    caption: daily3Caption,
                    maxSide: ringMax,
                    tint: habitPct >= 1 ? WColor.forest : WColor.gold
                )
                VStack(alignment: .leading, spacing: 7) {
                    Text("TODAY")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundStyle(WColor.gold)
                        .tracking(0.6)
                    HStack(spacing: 8) {
                        miniStat(title: "Protein", value: "\(snap.proteinGrams)g", pct: proteinPct, tint: WColor.gold)
                        miniStat(title: "Water", value: snap.waterGoal > 0 ? "\(snap.waterAmount)/\(snap.waterGoal)" : "\(snap.waterAmount)", pct: waterPct, tint: WColor.coral)
                    }
                    if snap.calories > 0 {
                        Text("\(snap.calories) cal · \(snap.moveMinutes) min move")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(WColor.muted)
                    } else if snap.moveMinutes > 0 {
                        Text("\(snap.moveMinutes) min move")
                            .font(.system(size: 11, weight: .semibold))
                            .foregroundStyle(WColor.muted)
                    }
                    workoutCard
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var workoutCard: some View {
        HStack(spacing: 8) {
            Circle()
                .fill(snap.hasWorkoutToday ? WColor.forest : WColor.coral.opacity(0.85))
                .frame(width: 8, height: 8)
            VStack(alignment: .leading, spacing: 1) {
                Text(snap.workoutTitleLine)
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(WColor.forest)
                    .lineLimit(1)
                Text(snap.workoutDetailLine)
                    .font(.system(size: 11, weight: .medium))
                    .foregroundStyle(WColor.muted)
                    .lineLimit(1)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 7)
        .background(Color.white.opacity(0.72))
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }

    private var lockCircle: some View {
        ZStack {
            AccessoryWidgetBackground()
            Gauge(value: habitPct) {
                Text(daily3Caption)
            } currentValueLabel: {
                Text("\(snap.habitsDone)")
                    .font(.system(size: 16, weight: .bold, design: .rounded))
            }
            .gaugeStyle(.accessoryCircular)
            .widgetAccentable()
        }
    }

    private var lockRect: some View {
        HStack(spacing: 8) {
            Gauge(value: habitPct) {
                Text(daily3Caption)
            } currentValueLabel: {
                Text("\(snap.habitsDone)/\(max(snap.habitsTotal, 0))")
                    .font(.system(size: 11, weight: .bold))
            }
            .gaugeStyle(.accessoryCircularCapacity)
            .widgetAccentable()
            VStack(alignment: .leading, spacing: 2) {
                if snap.inChallenge {
                    Text(liveSoon ? "Class 1:00 pm" : "Day \(max(snap.challengeDayN, 1)) · \(snap.challengeDayTitle)")
                        .font(.headline)
                        .lineLimit(1)
                } else {
                    Text("\(daily3Caption) · \(snap.proteinGrams)g")
                        .font(.headline)
                        .lineLimit(1)
                }
                Text(snap.hasWorkoutToday ? snap.workoutTitleLine : snap.workoutDetailLine)
                    .font(.caption)
                    .lineLimit(1)
            }
            Spacer(minLength: 0)
        }
    }

    private var lockInline: some View {
        Text(snap.inChallenge
             ? (liveSoon ? "Class 1:00 · tap to join" : "Day \(max(snap.challengeDayN, 1)) · \(snap.daily3Line)")
             : (snap.hasWorkoutToday
                ? "\(snap.daily3Line) \(daily3Caption) · \(snap.workoutTitleLine)"
                : "\(snap.daily3Line) \(daily3Caption) · \(snap.proteinGrams)g"))
    }

    /// Grows with the widget container, up to a cap for the current family, and re-reads that size when the widget is resized.
    private var ringMax: CGFloat {
        switch family {
        case .systemSmall: 86
        case .systemMedium: 100
        case .systemLarge: 160
        case .systemExtraLarge: 200
        default: 108
        }
    }

    private func miniStat(title: String, value: String, pct: Double, tint: Color) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title.uppercased())
                .font(.system(size: 9, weight: .bold))
                .foregroundStyle(WColor.muted)
            Text(value)
                .font(.system(size: 13, weight: .bold, design: .rounded))
                .foregroundStyle(WColor.forest)
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(WColor.track)
                    Capsule().fill(tint)
                        .frame(width: max(6, geo.size.width * pct))
                }
            }
            .frame(height: 5)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct FittingRing: View {
    var percent: Double
    var center: String
    var caption: String
    var maxSide: CGFloat
    var tint: Color = WColor.gold

    var body: some View {
        Color.clear
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: maxSide, maxHeight: maxSide)
            .overlay {
                GeometryReader { geo in
                    let side = min(geo.size.width, geo.size.height)
                    ProgressRing(percent: percent, center: center, caption: caption, size: side, tint: tint)
                        .frame(width: side, height: side)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                }
            }
            .frame(maxWidth: .infinity)
    }
}

private struct ProgressRing: View {
    var percent: Double
    var center: String
    var caption: String
    var size: CGFloat
    var tint: Color

    var body: some View {
        ZStack {
            Circle().stroke(WColor.track, lineWidth: 10)
            Circle()
                .trim(from: 0, to: max(0.02, percent))
                .stroke(tint, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text(center)
                    .font(.system(size: size > 100 ? 26 : 20, weight: .bold, design: .rounded))
                    .foregroundStyle(WColor.forest)
                Text(caption)
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(WColor.muted)
            }
        }
        .frame(width: size, height: size)
    }
}

struct HabitTrackerWidget: Widget {
    let kind = "HabitTrackerWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            HabitTrackerWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Today")
        .description("Daily 3 progress, today’s stats, and your latest workout.")
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .systemLarge,
            .systemExtraLarge,
            .accessoryCircular,
            .accessoryRectangular,
            .accessoryInline,
        ])
    }
}
