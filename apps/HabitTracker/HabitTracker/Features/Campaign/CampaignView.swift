import EventKit
import EventKitUI
import SwiftUI
import UserNotifications

// Seasonal "open a gift" campaigns (12 Days of Christmas, Easter, ...).
// Everything here is driven by `seasonalCampaigns.getActiveForApp`, so a new
// campaign made in admin shows up without an app release. The server decides
// what is unlocked; locked days arrive with only a number, teaser and time.

struct CampaignCalendar: Codable, Equatable {
    let campaign: CampaignSummary
    let signedUp: Bool
    let firstName: String?
    let days: [CampaignDay]
}

struct CampaignSummary: Codable, Equatable {
    let slug: String
    let title: String
    let subtitle: String?
    let theme: String
    let timezone: String
    let startDate: String
    let dayCount: Int
    let startsAt: String
    let endsAt: String
    let status: String
}

struct CampaignDay: Codable, Hashable, Identifiable {
    let dayNumber: Int
    let isBonus: Bool
    let unlocked: Bool
    let unlockAt: String
    let teaser: String
    let title: String?
    let description: String?
    let giftType: String?
    let giftUrl: String?
    let recipeBody: String?
    let imageUrl: String?

    var id: String { "\(isBonus ? "bonus" : "day")-\(dayNumber)" }
    var unlockDate: Date { CampaignDates.parse(unlockAt) ?? .distantFuture }
}

enum CampaignDates {
    private static let withFraction: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
    private static let plain: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime]
        return f
    }()

    static func parse(_ s: String) -> Date? { withFraction.date(from: s) ?? plain.date(from: s) }

    static func short(_ date: Date, tz: String) -> String {
        let f = DateFormatter()
        f.timeZone = TimeZone(identifier: tz) ?? AppConfig.mountainTimeZone
        f.dateFormat = "MMM d"
        return f.string(from: date)
    }

    static func monthDay(_ date: Date, tz: String) -> String {
        let f = DateFormatter()
        f.timeZone = TimeZone(identifier: tz) ?? AppConfig.mountainTimeZone
        f.dateFormat = "MMMM d"
        return f.string(from: date)
    }

    static func weekday(_ date: Date, tz: String) -> String {
        let f = DateFormatter()
        f.timeZone = TimeZone(identifier: tz) ?? AppConfig.mountainTimeZone
        f.dateFormat = "EEEE, MMM d"
        return f.string(from: date)
    }

    static func countdown(to date: Date, from now: Date) -> String {
        let s = max(0, Int(date.timeIntervalSince(now)))
        let d = s / 86_400, h = (s % 86_400) / 3600, m = (s % 3600) / 60, sec = s % 60
        if d > 0 { return "\(d)d \(h)h \(m)m" }
        return String(format: "%02dh %02dm %02ds", h, m, sec)
    }
}

enum CampaignPalette {
    static let pink = Color(red: 232 / 255, green: 87 / 255, blue: 126 / 255)
    static let deepPink = Color(red: 217 / 255, green: 68 / 255, blue: 109 / 255)
    static let green = Color(red: 31 / 255, green: 122 / 255, blue: 90 / 255)
    static let goldSoft = Color(red: 246 / 255, green: 231 / 255, blue: 196 / 255)
    static let pinkSoft = Color(red: 253 / 255, green: 228 / 255, blue: 234 / 255)
    static let giftColors: [Color] = [
        Color(red: 63 / 255, green: 183 / 255, blue: 176 / 255), pink, green, HTTheme.gold,
        Color(red: 226 / 255, green: 59 / 255, blue: 74 / 255), Color(red: 90 / 255, green: 155 / 255, blue: 224 / 255),
    ]
    static func gift(_ n: Int) -> Color { giftColors[(max(n, 1) - 1) % giftColors.count] }

    /// Box colors for the drawn present, none gold, so the gold ribbon always shows.
    static let presentColors: [Color] = [
        Color(red: 63 / 255, green: 183 / 255, blue: 176 / 255), pink, green,
        Color(red: 226 / 255, green: 59 / 255, blue: 74 / 255), Color(red: 90 / 255, green: 155 / 255, blue: 224 / 255), deepPink,
    ]
    static func present(_ n: Int) -> Color { presentColors[(max(n, 1) - 1) % presentColors.count] }
}

/// Which gift-calendar screen is up. One sheet, so moving from the welcome to the
/// calendar is a single, clean hand-off.
enum CampaignRoute: String, Identifiable {
    case welcome
    case calendar
    var id: String { rawValue }
}

@Observable
@MainActor
final class CampaignStore {
    private let auth: AuthStore
    private(set) var calendar: CampaignCalendar?
    var route: CampaignRoute?
    /// Day named by an email link or the morning push. Its present bounces and gets a glow.
    var focusDay: Int?
    /// Gifts this person has already unwrapped on this phone (they open without the animation).
    private(set) var openedIDs: Set<String> = []

    private static let cacheKey = "campaign.cache.v1"

    init(auth: AuthStore) {
        self.auth = auth
        // The last calendar, so the home card and calendar show instantly; load() refreshes it.
        if let data = UserDefaults.standard.data(forKey: Self.cacheKey),
           let cached = try? JSONDecoder().decode(CampaignCalendar.self, from: data),
           !Self.isPastAppWindow(cached) {
            calendar = cached
            syncOpened()
        }
    }

    /// The app shows a campaign until a week after its last day (same as the server).
    private static func isPastAppWindow(_ calendar: CampaignCalendar, now: Date = Date()) -> Bool {
        guard let ends = CampaignDates.parse(calendar.campaign.endsAt) else { return false }
        return now > ends.addingTimeInterval(7 * 86_400)
    }

    /// The day people should open right now (live campaigns only).
    var today: Int? {
        guard let calendar, calendar.campaign.status == "live" else { return nil }
        return calendar.days.filter { $0.unlocked && !$0.isBonus }.map(\.dayNumber).max()
    }

    /// Today's gift is out and not unwrapped yet: the present bounces.
    var todayWaiting: Bool {
        guard let today, let calendar,
              let day = calendar.days.first(where: { $0.dayNumber == today && !$0.isBonus }) else { return false }
        return !hasOpened(day)
    }

    var nextLocked: CampaignDay? {
        calendar?.days.filter { !$0.unlocked && !$0.isBonus }.min { $0.dayNumber < $1.dayNumber }
    }

    func load() async {
        guard auth.isSignedIn else {
            calendar = nil
            return
        }
        do {
            let next: CampaignCalendar = try await auth.client.query(
                "seasonalCampaigns.getActiveForApp",
                cachePolicy: .reloadIgnoringLocalCacheData
            )
            if Task.isCancelled { return }
            apply(next)
        } catch APIError.empty {
            // The server answered null: no campaign is running.
            apply(nil)
        } catch APIError.unauthorized {
            apply(nil)
        } catch {
            // Offline or a hiccup: keep the saved calendar, unless it has run its course.
            if let calendar, Self.isPastAppWindow(calendar) { apply(nil) }
        }
    }

    private func apply(_ next: CampaignCalendar?) {
        calendar = next
        if let next, let data = try? JSONEncoder().encode(next) {
            UserDefaults.standard.set(data, forKey: Self.cacheKey)
        } else {
            UserDefaults.standard.removeObject(forKey: Self.cacheKey)
        }
        syncOpened()
    }

    // MARK: Opened gifts

    private var openedKey: String? { calendar.map { "campaign.opened.\($0.campaign.slug)" } }

    private func syncOpened() {
        guard let openedKey else { openedIDs = []; return }
        openedIDs = Set(UserDefaults.standard.stringArray(forKey: openedKey) ?? [])
    }

    func hasOpened(_ day: CampaignDay) -> Bool { openedIDs.contains(day.id) }

    func markOpened(_ day: CampaignDay) {
        guard let openedKey, !openedIDs.contains(day.id) else { return }
        openedIDs.insert(day.id)
        UserDefaults.standard.set(Array(openedIDs), forKey: openedKey)
    }

    // MARK: Presenting

    private var welcomeKey: String? { calendar.map { "campaign.welcomed.\($0.campaign.slug)" } }

    /// The one-time welcome, the first time the app is opened while this campaign runs.
    func presentWelcomeIfNeeded() {
        guard auth.isSignedIn, route == nil, let calendar, let welcomeKey,
              calendar.campaign.status != "ended",
              !UserDefaults.standard.bool(forKey: welcomeKey) else { return }
        UserDefaults.standard.set(true, forKey: welcomeKey)
        route = .welcome
    }

    func openCalendar() {
        route = .calendar
    }

    /// From an email link or a push: fresh data, then the gift calendar with that day highlighted.
    func openFromLink(day: Int?) async {
        await load()
        guard let calendar else { return }
        focusDay = day.flatMap { n in calendar.days.contains { $0.dayNumber == n && !$0.isBonus } ? n : nil }
        // They came for a gift, so skip the welcome.
        if let welcomeKey { UserDefaults.standard.set(true, forKey: welcomeKey) }
        route = .calendar
    }

    func giftURL(_ day: CampaignDay) -> URL? {
        guard let raw = day.giftUrl, !raw.isEmpty else { return nil }
        if raw.hasPrefix("/") { return URL(string: AppConfig.apiRoot.absoluteString + raw) }
        return URL(string: raw)
    }
}

// MARK: - Bounce

/// Today's gift hops gently so people know to tap it. Off for Reduce Motion.
private struct CampaignBounce: ViewModifier {
    let active: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @ViewBuilder
    func body(content: Content) -> some View {
        if active && !reduceMotion {
            // Loops until `active` turns false (for example, once the gift is unwrapped).
            content.phaseAnimator([false, true]) { view, up in
                view.offset(y: up ? -7 : 0)
            } animation: { _ in
                .easeInOut(duration: 0.55)
            }
        } else {
            content
        }
    }
}

extension View {
    func campaignBounce(_ active: Bool) -> some View { modifier(CampaignBounce(active: active)) }
}

// MARK: - Home card

/// Small card at the top of the Habits tab while a campaign is running.
struct CampaignHomeCard: View {
    @Bindable var store: CampaignStore

    var body: some View {
        if let calendar = store.calendar {
            Button {
                store.openCalendar()
            } label: {
                HStack(spacing: 14) {
                    Image(systemName: "gift.fill")
                        .font(.system(size: 30))
                        .foregroundStyle(.white)
                        .campaignBounce(store.todayWaiting)
                        .frame(width: 54, height: 54)
                        .background(CampaignPalette.pink, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                    VStack(alignment: .leading, spacing: 3) {
                        Text(calendar.campaign.title)
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                        TimelineView(.periodic(from: .now, by: 1)) { ctx in
                            Text(subtitle(calendar, now: ctx.date))
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(CampaignPalette.deepPink)
                                .monospacedDigit()
                        }
                    }
                    Spacer(minLength: 4)
                    Image(systemName: "chevron.right")
                        .font(.footnote.weight(.bold))
                        .foregroundStyle(HTTheme.muted)
                }
                .padding(14)
                .background(
                    LinearGradient(colors: [CampaignPalette.pinkSoft, CampaignPalette.goldSoft], startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 24, style: .continuous)
                )
                .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(CampaignPalette.pink.opacity(0.35), lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens the gift calendar")
        }
    }

    private func subtitle(_ calendar: CampaignCalendar, now: Date) -> String {
        if let today = store.today, store.todayWaiting {
            return "Day \(today) is here. Tap to unwrap!"
        }
        if store.today != nil, let next = store.nextLocked {
            return "Next gift in \(CampaignDates.countdown(to: next.unlockDate, from: now))"
        }
        if store.today != nil {
            return calendar.campaign.theme == "christmas" ? "Every gift is open. Merry Christmas!" : "Every gift is open!"
        }
        if calendar.campaign.status == "ended" {
            return "Every gift is still open for you"
        }
        if let next = store.nextLocked {
            return "Day \(next.dayNumber) unwraps in \(CampaignDates.countdown(to: next.unlockDate, from: now))"
        }
        return "Tap to see your gifts"
    }
}

// MARK: - Calendar sheet

struct CampaignSheet: View {
    @Bindable var store: CampaignStore
    @Environment(\.dismiss) private var dismiss
    @State private var openDay: CampaignDay?
    @State private var nudge: String?
    @State private var reminder: CampaignReminder?
    /// A present being unwrapped right now (the animation is playing over the calendar).
    @State private var unwrapping: CampaignDay?
    /// nil until checked. Hides the 7 AM button once notifications are allowed.
    @State private var notifyStatus: UNAuthorizationStatus?

    private let columns = [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]

    var body: some View {
        NavigationStack {
            ScrollView {
                if let calendar = store.calendar {
                    VStack(spacing: 18) {
                        header(calendar)
                        LazyVGrid(columns: columns, spacing: 12) {
                            ForEach(calendar.days.filter { !$0.isBonus }) { day in
                                door(day, calendar: calendar)
                            }
                        }
                        ForEach(calendar.days.filter { $0.isBonus && $0.unlocked }) { bonus in
                            bonusCard(bonus)
                        }
                        footerNote(calendar)
                        if store.nextLocked != nil, let status = notifyStatus, status != .authorized, status != .provisional {
                            Button {
                                Task { await turnOnGiftReminders(status) }
                            } label: {
                                Label(status == .denied ? "Turn on 7 AM gift reminders in Settings" : "Remind me at 7 AM when each gift opens",
                                      systemImage: "bell.badge")
                                    .font(.subheadline.weight(.bold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 12)
                                    .foregroundStyle(.white)
                                    .background(CampaignPalette.green, in: Capsule())
                            }
                            .buttonStyle(.plain)
                            .accessibilityHint("Allows a notification each morning when a new gift unwraps")
                        }
                        if let plan = CampaignReminder.plan(for: calendar, store: store) {
                            Button {
                                reminder = plan
                            } label: {
                                Label("Add daily reminders to Apple Calendar", systemImage: "calendar.badge.plus")
                                    .font(.subheadline.weight(.bold))
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 12)
                                    .foregroundStyle(CampaignPalette.green)
                                    .background(Color.white, in: Capsule())
                                    .overlay(Capsule().stroke(CampaignPalette.green, lineWidth: 2))
                            }
                            .buttonStyle(.plain)
                            .accessibilityHint("Opens Calendar with a 7 AM reminder for each day still to come")
                        }
                    }
                    .padding(16)
                } else {
                    ContentUnavailableView("No gifts right now", systemImage: "gift", description: Text("Check back soon."))
                        .padding(.top, 60)
                }
            }
            .background(HTTheme.cream.ignoresSafeArea())
            .navigationTitle(store.calendar?.campaign.title ?? "Gifts")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .sheet(item: $reminder) { plan in
                AddToCalendarSheet(plan: plan) { saved in
                    reminder = nil
                    if saved { show("Added to your calendar. See you tomorrow! 🎁") }
                }
                .ignoresSafeArea()
            }
            .navigationDestination(item: $openDay) { day in
                CampaignGiftView(store: store, day: day)
            }
            .refreshable { await store.load() }
            .overlay(alignment: .bottom) {
                if let nudge {
                    Text(nudge)
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 10)
                        .background(HTTheme.forest, in: Capsule())
                        .padding(.bottom, 20)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
        }
        .overlay {
            if let day = unwrapping {
                CampaignUnwrapView(
                    label: day.isBonus ? "Surprise!" : "Day \(day.dayNumber)",
                    title: day.title ?? day.teaser,
                    color: day.isBonus ? CampaignPalette.green : CampaignPalette.present(day.dayNumber)
                ) {
                    store.markOpened(day)
                    openDay = day
                    withAnimation(.easeOut(duration: 0.3)) { unwrapping = nil }
                }
                .transition(.opacity)
            }
        }
        .task { await refreshNotifyStatus() }
        .onDisappear { store.focusDay = nil }
        .task {
            // Ask the server again when the next door is due.
            while !Task.isCancelled {
                guard let next = store.nextLocked else { break }
                let wait = next.unlockDate.timeIntervalSinceNow + 2
                if wait > 6 * 3600 { break }
                try? await Task.sleep(for: .seconds(max(1, wait)))
                await store.load()
            }
        }
    }

    private func refreshNotifyStatus() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        notifyStatus = settings.authorizationStatus
    }

    /// Asks for notification permission (or opens Settings if it was turned off before)
    /// so the server's 7 AM gift push reaches this phone.
    private func turnOnGiftReminders(_ status: UNAuthorizationStatus) async {
        if status == .denied {
            if let url = URL(string: UIApplication.openSettingsURLString) {
                _ = await UIApplication.shared.open(url)
            }
            return
        }
        let ok = await NotificationService.requestAuthorization()
        await refreshNotifyStatus()
        if ok { show("You're set. See you at 7 AM! 🎁") }
    }

    /// First time: the unwrap plays, then the gift opens. After that, it opens straight away.
    private func open(_ day: CampaignDay) {
        if store.hasOpened(day) || !CampaignArt.animationsAllowed {
            store.markOpened(day)
            openDay = day
        } else {
            withAnimation(.easeIn(duration: 0.2)) { unwrapping = day }
        }
    }

    private func header(_ calendar: CampaignCalendar) -> some View {
        VStack(spacing: 8) {
            Text(calendar.campaign.title)
                .font(HTTheme.title)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
            if let subtitle = calendar.campaign.subtitle {
                Text(subtitle)
                    .font(.subheadline)
                    .foregroundStyle(.white.opacity(0.95))
                    .multilineTextAlignment(.center)
            }
            TimelineView(.periodic(from: .now, by: 1)) { ctx in
                Group {
                    if let today = store.today, store.todayWaiting {
                        Text("Day \(today) is here. Tap the bouncing gift!")
                    } else if calendar.campaign.status == "ended" {
                        Text("That's a wrap! Every gift is still open.")
                    } else if let next = store.nextLocked {
                        Text("Day \(next.dayNumber) unwraps in \(CampaignDates.countdown(to: next.unlockDate, from: ctx.date))")
                            .monospacedDigit()
                    }
                }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(CampaignPalette.deepPink)
                .padding(.horizontal, 14)
                .padding(.vertical, 8)
                .background(.white, in: Capsule())
            }
        }
        .padding(20)
        .frame(maxWidth: .infinity)
        .background(
            LinearGradient(colors: [CampaignPalette.pink, CampaignPalette.deepPink], startPoint: .topLeading, endPoint: .bottomTrailing),
            in: RoundedRectangle(cornerRadius: 26, style: .continuous)
        )
    }

    @ViewBuilder
    private func door(_ day: CampaignDay, calendar: CampaignCalendar) -> some View {
        let opened = store.hasOpened(day)
        let isToday = day.unlocked && day.dayNumber == store.today && !opened
        let isFocus = day.dayNumber == store.focusDay
        Button {
            if day.unlocked {
                open(day)
            } else {
                show("No peeking! Day \(day.dayNumber) opens \(CampaignDates.weekday(day.unlockDate, tz: calendar.campaign.timezone)).")
            }
        } label: {
            VStack(spacing: 6) {
                Image(systemName: day.unlocked ? "gift.fill" : "lock.fill")
                    .font(.system(size: day.unlocked ? 34 : 24))
                    .foregroundStyle(day.unlocked ? CampaignPalette.gift(day.dayNumber) : HTTheme.muted.opacity(0.6))
                    .campaignBounce(isToday || (isFocus && day.unlocked && !opened))
                    .frame(height: 40)
                    .overlay(alignment: .topTrailing) {
                        if opened {
                            Image(systemName: "checkmark.circle.fill")
                                .font(.system(size: 15))
                                .foregroundStyle(CampaignPalette.green)
                                .background(Circle().fill(.white))
                                .offset(x: 10, y: -2)
                                .accessibilityHidden(true)
                        }
                    }
                Text("Day \(day.dayNumber)")
                    .font(.system(.headline, design: .serif))
                    .foregroundStyle(day.unlocked ? HTTheme.forest : HTTheme.muted)
                Text(day.unlocked ? (opened ? (day.title ?? day.teaser) : "Tap to unwrap!") : CampaignDates.short(day.unlockDate, tz: calendar.campaign.timezone))
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(day.unlocked && !opened ? CampaignPalette.deepPink : HTTheme.muted)
                    .multilineTextAlignment(.center)
                    .lineLimit(2)
            }
            .padding(.vertical, 12)
            .padding(.horizontal, 6)
            .frame(maxWidth: .infinity, minHeight: 118)
            .background(isToday ? CampaignPalette.pinkSoft : (day.unlocked ? Color.white : Color(white: 0.96)), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(
                        isToday ? CampaignPalette.pink : (isFocus ? HTTheme.gold : HTTheme.roseBorder),
                        style: StrokeStyle(lineWidth: isToday || isFocus ? 2 : 1, dash: isToday ? [6, 4] : [])
                    )
            )
        }
        .buttonStyle(.plain)
        .accessibilityLabel(day.unlocked ? (opened ? "Day \(day.dayNumber), \(day.title ?? "opened")" : "Day \(day.dayNumber), ready to unwrap") : "Day \(day.dayNumber), locked")
    }

    private func bonusCard(_ bonus: CampaignDay) -> some View {
        Button { open(bonus) } label: {
            HStack(spacing: 12) {
                Image(systemName: "sparkles")
                    .font(.system(size: 30))
                    .foregroundStyle(CampaignPalette.deepPink)
                    .campaignBounce(!store.hasOpened(bonus))
                VStack(alignment: .leading, spacing: 2) {
                    Text("Surprise! \(bonus.title ?? "A bonus gift")")
                        .font(.system(.headline, design: .serif))
                        .foregroundStyle(CampaignPalette.deepPink)
                    if let d = bonus.description {
                        Text(d).font(.caption).foregroundStyle(HTTheme.muted)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(14)
            .background(CampaignPalette.goldSoft, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(HTTheme.gold, lineWidth: 2))
        }
        .buttonStyle(.plain)
    }

    private func footerNote(_ calendar: CampaignCalendar) -> some View {
        let text: String
        if calendar.campaign.status == "ended" {
            text = "Every gift stays open for you. Come back any time."
        } else if let today = store.today, today < calendar.campaign.dayCount {
            text = "Come back tomorrow to unwrap your next gift."
        } else if store.today != nil {
            text = "Merry Christmas from our family to yours."
        } else {
            text = "The first gift unwraps \(CampaignDates.weekday(CampaignDates.parse(calendar.campaign.startsAt) ?? .now, tz: calendar.campaign.timezone))."
        }
        return Text(text)
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(HTTheme.forest)
            .multilineTextAlignment(.center)
            .padding(14)
            .frame(maxWidth: .infinity)
            .background(CampaignPalette.goldSoft, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func show(_ message: String) {
        withAnimation { nudge = message }
        Task {
            try? await Task.sleep(for: .seconds(2.6))
            withAnimation { nudge = nil }
        }
    }
}

// MARK: - Apple Calendar reminders

/// A 7:00 AM "open today's gift" reminder for each day that hasn't opened yet.
struct CampaignReminder: Identifiable {
    let id = UUID()
    let title: String
    let start: Date
    let count: Int
    let pageURL: URL?

    @MainActor
    static func plan(for calendar: CampaignCalendar, store: CampaignStore) -> CampaignReminder? {
        guard let next = store.nextLocked else { return nil }
        let count = calendar.campaign.dayCount - next.dayNumber + 1
        guard count > 0 else { return nil }
        return CampaignReminder(
            title: "🎁 Open today's gift: \(calendar.campaign.title)",
            start: next.unlockDate.addingTimeInterval(7 * 3600),
            count: count,
            pageURL: URL(string: AppConfig.apiRoot.absoluteString + "/" + calendar.campaign.slug)
        )
    }
}

/// Apple's own "New Event" screen, pre-filled. Since iOS 17 it runs outside the
/// app, so no calendar permission prompt is needed; the person just taps Add.
struct AddToCalendarSheet: UIViewControllerRepresentable {
    let plan: CampaignReminder
    let onDone: (Bool) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onDone: onDone) }

    func makeUIViewController(context: Context) -> EKEventEditViewController {
        let store = EKEventStore()
        let event = EKEvent(eventStore: store)
        event.title = plan.title
        event.startDate = plan.start
        event.endDate = plan.start.addingTimeInterval(15 * 60)
        event.url = plan.pageURL
        event.notes = "A new gift unwraps today. Open the Mind and Body Reset app or \(plan.pageURL?.absoluteString ?? "the website")."
        event.addRecurrenceRule(EKRecurrenceRule(recurrenceWith: .daily, interval: 1, end: EKRecurrenceEnd(occurrenceCount: plan.count)))
        event.addAlarm(EKAlarm(relativeOffset: 0))
        let controller = EKEventEditViewController()
        controller.eventStore = store
        controller.event = event
        controller.editViewDelegate = context.coordinator
        return controller
    }

    func updateUIViewController(_ uiViewController: EKEventEditViewController, context: Context) {}

    final class Coordinator: NSObject, EKEventEditViewDelegate {
        let onDone: (Bool) -> Void
        init(onDone: @escaping (Bool) -> Void) { self.onDone = onDone }

        func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
            onDone(action == .saved)
        }
    }
}

// MARK: - One gift

struct CampaignGiftView: View {
    @Bindable var store: CampaignStore
    let day: CampaignDay
    @State private var preview: ProgramFilePreview?
    @State private var browser: IdentifiedURL?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(day.isBonus ? "Surprise bonus" : "Day \(day.dayNumber)")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.gold)
                    .textCase(.uppercase)
                Text(day.title ?? day.teaser)
                    .font(HTTheme.title)
                    .foregroundStyle(HTTheme.forest)
                if let raw = day.imageUrl, let url = URL(string: raw) {
                    AsyncImage(url: url) { image in
                        image.resizable().scaledToFit()
                    } placeholder: {
                        Color.clear.frame(height: 1)
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                }
                if let description = day.description {
                    Text(description)
                        .font(.body)
                        .foregroundStyle(HTTheme.forest)
                }
                if let url = store.giftURL(day) {
                    Button {
                        if day.giftType == "pdf" {
                            preview = ProgramFilePreview(id: day.id, url: url, name: day.title ?? "Gift")
                        } else {
                            browser = IdentifiedURL(url: url)
                        }
                    } label: {
                        Label(day.giftType == "video" ? "Watch my gift" : "Get my freebie", systemImage: day.giftType == "video" ? "play.fill" : "gift.fill")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(CampaignPalette.green, in: Capsule())
                            .foregroundStyle(.white)
                    }
                    .buttonStyle(.plain)
                }
                if let recipe = day.recipeBody, !recipe.isEmpty {
                    CampaignMarkdown(text: recipe)
                        .padding(16)
                        .background(Color.white, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(HTTheme.roseBorder, lineWidth: 1))
                }
                if !day.isBonus, day.dayNumber == store.today, let calendar = store.calendar, day.dayNumber < calendar.campaign.dayCount {
                    Text("Come back tomorrow to unwrap Day \(day.dayNumber + 1)!")
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(CampaignPalette.deepPink)
                        .padding(12)
                        .frame(maxWidth: .infinity)
                        .background(CampaignPalette.pinkSoft, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
            }
            .padding(16)
        }
        .background(HTTheme.cream.ignoresSafeArea())
        .navigationBarTitleDisplayMode(.inline)
        .sheet(item: $preview) { item in
            InAppFilePreview(remote: item.url, name: item.name)
        }
        .sheet(item: $browser) { item in
            InAppSafari(url: item.url).ignoresSafeArea()
        }
    }
}

/// Renders the simple markdown used for recipes: headings, lists, quotes, rules.
struct CampaignMarkdown: View {
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            ForEach(Array(text.components(separatedBy: "\n").enumerated()), id: \.offset) { _, raw in
                line(raw.trimmingCharacters(in: .whitespaces))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func line(_ s: String) -> some View {
        if s.isEmpty {
            Color.clear.frame(height: 2)
        } else if s == "---" {
            Divider().padding(.vertical, 6)
        } else if s.hasPrefix("### ") {
            Text(inline(String(s.dropFirst(4)))).font(.subheadline.weight(.bold)).foregroundStyle(HTTheme.forest).padding(.top, 4)
        } else if s.hasPrefix("## ") {
            Text(inline(String(s.dropFirst(3)))).font(.system(.title3, design: .serif).weight(.bold)).foregroundStyle(CampaignPalette.deepPink).padding(.top, 6)
        } else if s.hasPrefix("# ") {
            Text(inline(String(s.dropFirst(2)))).font(.system(.title2, design: .serif).weight(.bold)).foregroundStyle(HTTheme.forest).padding(.top, 8)
        } else if s.hasPrefix("- ") {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("•").foregroundStyle(HTTheme.gold)
                Text(inline(String(s.dropFirst(2)))).font(.subheadline)
            }
        } else if s.hasPrefix("> ") {
            Text(inline(String(s.dropFirst(2))))
                .font(.subheadline)
                .padding(10)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(CampaignPalette.goldSoft, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
        } else if let dot = s.firstIndex(of: "."), s[s.startIndex..<dot].allSatisfy(\.isNumber), !s[s.startIndex..<dot].isEmpty {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text(String(s[s.startIndex...dot])).font(.subheadline.weight(.bold)).foregroundStyle(CampaignPalette.pink)
                Text(inline(String(s[s.index(after: dot)...]).trimmingCharacters(in: .whitespaces))).font(.subheadline)
            }
        } else {
            Text(inline(s)).font(.subheadline)
        }
    }

    private func inline(_ s: String) -> AttributedString {
        (try? AttributedString(markdown: s, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(s)
    }
}
