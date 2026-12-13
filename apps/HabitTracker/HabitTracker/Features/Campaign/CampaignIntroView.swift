import SwiftUI
import UIKit
import UserNotifications

// Gift-calendar moments, built the way iOS does them:
// - Launch never waits on anything here. The app opens straight to its content.
// - CampaignWelcomeView: a one-time welcome sheet, like Apple's "What's New" screens.
// - CampaignUnwrapView: the celebration plays when someone taps a present they haven't
//   opened yet, then the gift opens. Already-opened gifts open straight away.
// Reduce Motion and VoiceOver skip the animation entirely.

enum CampaignArt {
    /// Deep holly green behind the welcome hero and the unwrap moment.
    static let night = Color(red: 14 / 255, green: 58 / 255, blue: 43 / 255)

    /// True when the unwrap animation should play (Reduce Motion off, VoiceOver off).
    static var animationsAllowed: Bool {
        !UIAccessibility.isReduceMotionEnabled && !UIAccessibility.isVoiceOverRunning
    }
}

// MARK: - Unwrap (on tap)

/// Plays over the gift calendar when someone opens a present for the first time:
/// the present springs in, wiggles, the lid pops off with a haptic and confetti,
/// the gift's name rises in, then the gift opens. Tap anywhere to skip ahead.
struct CampaignUnwrapView: View {
    let label: String
    let title: String
    let color: Color
    let onDone: () -> Void

    @State private var step = 0
    @State private var wiggle: Double = 0
    @State private var finished = false

    private static let pieces: [ConfettiPiece] = (0..<30).map { i in
        let angle = Double(i) / 30 * 2 * Double.pi + Double(i % 3) * 0.17
        let distance = 130 + Double((i * 37) % 110)
        return ConfettiPiece(
            id: i,
            dx: cos(angle) * distance,
            dy: sin(angle) * distance - 40,
            spin: Double((i * 53) % 360),
            color: CampaignPalette.gift(i + 1),
            wide: i % 2 == 0
        )
    }

    var body: some View {
        ZStack {
            CampaignArt.night.opacity(0.96).ignoresSafeArea()
            CampaignSnow().ignoresSafeArea().allowsHitTesting(false)
            VStack(spacing: 18) {
                ZStack {
                    Circle()
                        .fill(RadialGradient(colors: [HTTheme.gold.opacity(0.55), HTTheme.gold.opacity(0)], center: .center, startRadius: 4, endRadius: 160))
                        .frame(width: 320, height: 320)
                        .scaleEffect(step >= 2 ? 1.1 : 0.2)
                        .opacity(step >= 2 ? 1 : 0)
                    ForEach(Self.pieces) { piece in
                        RoundedRectangle(cornerRadius: 2, style: .continuous)
                            .fill(piece.color)
                            .frame(width: piece.wide ? 12 : 7, height: piece.wide ? 7 : 14)
                            .rotationEffect(.degrees(step >= 2 ? piece.spin : 0))
                            .offset(x: step >= 2 ? piece.dx : 0, y: step >= 2 ? piece.dy : 0)
                            .opacity(step == 2 || step == 3 ? 1 : 0)
                    }
                    CampaignPresentArt(color: color, lidOpen: step >= 2)
                        .frame(width: 160, height: 160)
                        .rotationEffect(.degrees(wiggle), anchor: .bottom)
                        .scaleEffect(step >= 1 ? 1 : 0.3)
                        .opacity(step >= 1 ? 1 : 0)
                }
                .frame(height: 280)

                VStack(spacing: 8) {
                    Text(label)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(CampaignPalette.goldSoft)
                        .textCase(.uppercase)
                    Text(title)
                        .font(.system(.title, design: .serif))
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.center)
                        .lineLimit(3)
                        .minimumScaleFactor(0.8)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.horizontal, 32)
                .opacity(step >= 3 ? 1 : 0)
                .offset(y: step >= 3 ? 0 : 16)
            }
        }
        .contentShape(Rectangle())
        .onTapGesture { finish() }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Unwrapping \(label): \(title)")
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { finish() }
        .task { await run() }
    }

    private func pause(_ ms: Int) async -> Bool {
        try? await Task.sleep(for: .milliseconds(ms))
        return !Task.isCancelled && !finished
    }

    private func run() async {
        guard await pause(60) else { return }
        withAnimation(.spring(response: 0.45, dampingFraction: 0.62)) { step = 1 }
        guard await pause(520) else { return }
        for angle in [9.0, -9.0, 7.0, -5.0, 0.0] {
            withAnimation(.easeInOut(duration: 0.08)) { wiggle = angle }
            guard await pause(85) else { return }
        }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        withAnimation(.spring(response: 0.55, dampingFraction: 0.7)) { step = 2 }
        guard await pause(380) else { return }
        withAnimation(.easeOut(duration: 0.45)) { step = 3 }
        guard await pause(1000) else { return }
        finish()
    }

    private func finish() {
        guard !finished else { return }
        finished = true
        onDone()
    }
}

// MARK: - Welcome (once per campaign)

/// Shown once, the first time someone opens the app while a gift calendar is running.
/// Explains the idea in three lines, offers the 7 AM reminder, then opens the calendar.
struct CampaignWelcomeView: View {
    @Bindable var store: CampaignStore
    @State private var notifyStatus: UNAuthorizationStatus?

    var body: some View {
        if let calendar = store.calendar {
            ScrollView {
                VStack(spacing: 22) {
                    hero
                    VStack(spacing: 8) {
                        Text("Welcome to \(calendar.campaign.title)")
                            .font(.system(.largeTitle, design: .serif))
                            .foregroundStyle(HTTheme.forest)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)
                        if let subtitle = calendar.campaign.subtitle {
                            Text(subtitle)
                                .font(.body)
                                .foregroundStyle(HTTheme.muted)
                                .multilineTextAlignment(.center)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .padding(.horizontal, 8)

                    VStack(alignment: .leading, spacing: 18) {
                        row("gift.fill", "A new gift every morning", whenLine(calendar))
                        row("hand.tap.fill", "Tap to unwrap", "Tap the bouncing present to open the day's gift. Every gift stays open once it's out.")
                        row("bell.badge.fill", "Never miss one", "Get a reminder at 7 AM when each gift opens.")
                    }
                    .padding(.horizontal, 6)
                }
                .padding(.horizontal, 24)
                .padding(.top, 24)
                .padding(.bottom, 12)
            }
            .background(HTTheme.cream.ignoresSafeArea())
            .safeAreaInset(edge: .bottom) { buttons }
            .presentationDragIndicator(.visible)
            .task { await refreshNotifyStatus() }
        } else {
            Color.clear.onAppear { store.route = nil }
        }
    }

    private var hero: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 28, style: .continuous).fill(CampaignArt.night)
            CampaignSnow()
                .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                .allowsHitTesting(false)
            CampaignPresentArt(color: CampaignPalette.pink, lidOpen: false)
                .frame(width: 120, height: 120)
                .campaignBounce(true)
        }
        .frame(height: 190)
        .accessibilityHidden(true)
    }

    private func row(_ symbol: String, _ title: String, _ detail: String) -> some View {
        HStack(alignment: .top, spacing: 16) {
            Image(systemName: symbol)
                .font(.title2)
                .foregroundStyle(CampaignPalette.deepPink)
                .frame(width: 34)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.headline)
                    .foregroundStyle(HTTheme.forest)
                Text(detail)
                    .font(.subheadline)
                    .foregroundStyle(HTTheme.muted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var buttons: some View {
        VStack(spacing: 10) {
            Button {
                store.route = .calendar
            } label: {
                Text("Open my calendar")
                    .font(.headline)
                    .frame(maxWidth: .infinity, minHeight: 50)
                    .foregroundStyle(.white)
                    .background(CampaignPalette.pink, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
            .buttonStyle(.plain)

            if let status = notifyStatus, status == .authorized || status == .provisional {
                Label("7 AM reminders are on", systemImage: "checkmark.circle.fill")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(CampaignPalette.green)
                    .frame(minHeight: 44)
            } else if notifyStatus != nil {
                Button {
                    Task { await turnOnReminders() }
                } label: {
                    Text(notifyStatus == .denied ? "Turn on reminders in Settings" : "Remind me at 7 AM")
                        .font(.headline)
                        .frame(maxWidth: .infinity, minHeight: 50)
                        .foregroundStyle(CampaignPalette.green)
                        .background(Color.white, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(CampaignPalette.green, lineWidth: 1.5))
                }
                .buttonStyle(.plain)
            }

            Button("Not now") { store.route = nil }
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
                .frame(minHeight: 44)
        }
        .padding(.horizontal, 24)
        .padding(.top, 12)
        .padding(.bottom, 8)
        .background(HTTheme.cream)
    }

    private func whenLine(_ calendar: CampaignCalendar) -> String {
        let tz = calendar.campaign.timezone
        let last = calendar.days.filter { !$0.isBonus }.max { $0.dayNumber < $1.dayNumber }
        let endText = last.map { CampaignDates.monthDay($0.unlockDate, tz: tz) } ?? ""
        if let start = CampaignDates.parse(calendar.campaign.startsAt), start > Date() {
            return "The first one unwraps \(CampaignDates.weekday(start, tz: tz)) at midnight, then one every day through \(endText)."
        }
        return "A new one unwraps every day at midnight through \(endText)."
    }

    private func refreshNotifyStatus() async {
        notifyStatus = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus
    }

    private func turnOnReminders() async {
        if notifyStatus == .denied {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                _ = await UIApplication.shared.open(url)
            }
            return
        }
        _ = await NotificationService.requestAuthorization()
        await refreshNotifyStatus()
    }
}

// MARK: - Shared art

private struct ConfettiPiece: Identifiable {
    let id: Int
    let dx: Double
    let dy: Double
    let spin: Double
    let color: Color
    let wide: Bool
}

/// A present with a gold ribbon and bow in the given color. The lid lifts off when open.
struct CampaignPresentArt: View {
    let color: Color
    let lidOpen: Bool

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            ZStack {
                RoundedRectangle(cornerRadius: w * 0.08, style: .continuous)
                    .fill(color)
                    .overlay(Rectangle().fill(HTTheme.gold).frame(width: w * 0.14))
                    .clipShape(RoundedRectangle(cornerRadius: w * 0.08, style: .continuous))
                    .frame(width: w * 0.82, height: h * 0.58)
                    .offset(y: h * 0.18)
                ZStack {
                    RoundedRectangle(cornerRadius: w * 0.06, style: .continuous)
                        .fill(color)
                        .overlay(Color.black.opacity(0.08))
                        .overlay(Rectangle().fill(HTTheme.gold).frame(width: w * 0.14))
                        .clipShape(RoundedRectangle(cornerRadius: w * 0.06, style: .continuous))
                        .frame(width: w * 0.94, height: h * 0.2)
                    PresentBow()
                        .frame(width: w * 0.5, height: h * 0.22)
                        .offset(y: -h * 0.19)
                }
                .offset(y: -h * 0.2)
                .rotationEffect(.degrees(lidOpen ? -24 : 0))
                .offset(x: lidOpen ? -w * 0.2 : 0, y: lidOpen ? -h * 0.45 : 0)
            }
            .frame(width: w, height: h)
        }
    }
}

private struct PresentBow: View {
    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            ZStack {
                Ellipse()
                    .fill(HTTheme.gold)
                    .frame(width: w * 0.5, height: h * 0.75)
                    .rotationEffect(.degrees(-30))
                    .offset(x: -w * 0.2)
                Ellipse()
                    .fill(HTTheme.gold)
                    .frame(width: w * 0.5, height: h * 0.75)
                    .rotationEffect(.degrees(30))
                    .offset(x: w * 0.2)
                Circle()
                    .fill(CampaignPalette.goldSoft)
                    .frame(width: h * 0.45, height: h * 0.45)
            }
            .frame(width: w, height: h)
        }
    }
}

/// Soft snow drawn in one Canvas. Still when Reduce Motion is on.
struct CampaignSnow: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        TimelineView(.animation(paused: reduceMotion)) { context in
            Canvas { gc, size in
                let t = reduceMotion ? 0 : context.date.timeIntervalSinceReferenceDate
                let width = Double(size.width)
                let height = Double(size.height)
                guard width > 0, height > 0 else { return }
                for i in 0..<50 {
                    let seed = Double(i)
                    let speed = 26 + (seed * 13).truncatingRemainder(dividingBy: 40)
                    let baseX = (seed * 97).truncatingRemainder(dividingBy: width)
                    let y = (t * speed + seed * 53).truncatingRemainder(dividingBy: height + 20) - 10
                    let x = baseX + sin(t * 0.8 + seed) * 12
                    let r = 1.5 + (seed * 7).truncatingRemainder(dividingBy: 3)
                    gc.fill(Path(ellipseIn: CGRect(x: x, y: y, width: r * 2, height: r * 2)), with: .color(.white.opacity(0.7)))
                }
            }
        }
    }
}
