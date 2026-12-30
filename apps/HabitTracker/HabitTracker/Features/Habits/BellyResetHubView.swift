import PhotosUI
import SwiftUI
import UIKit

struct BellyResetHubState: Codable {
    var today: String
    var startDate: String
    var endDate: String
    var rampStartDate: String
    var rampEndDate: String
    var paid: Bool
    var rampJoined: Bool
    var checkoutUrl: String
    var facebookGroupUrl: String?
    var dayNumber: Int?
    var unlocked: BellyDaily3Unlock
    var days: [BellyDayContent]
    var todayContent: BellyDayContent?
    var checkins: BellyCheckins
    var scorecard: BellyScoreCompare?
    var rampDay: Int?
    var rampGoals: [BellyRampGoal]
    var groups: [BellyGroup]
    var progress: [BellyGroupProgress]
    var giveawayEntries: Int
    var announcedWinners: [BellyWinner]
    var referralLink: String?
    var paidReferrals: Int
    var kickstartUrl: String?
    var showKickstart: Bool
    var medical: String
    var priceUsd: Double?
    var challengeRange: String?
    var joinMyths: [BellyJoinMyth]?
    var programName: String?
    var programOffer: BellyProgramOffer?
}

struct BellyJoinMyth: Codable, Identifiable {
    var dayNumber: Int
    var myth: String
    var id: Int { dayNumber }
}

struct BellyProgramOffer: Codable {
    var kind: String
    var priceLabel: String
    var listPriceLabel: String?
    var deadlineLabel: String?
    var challengePriceCopy: String?
    var gentleDeadline: String?
}

struct BellyDaily3Unlock: Codable {
    var fuel: Bool
    var move: Bool
    var reset: Bool
}

struct BellyDayContent: Codable, Identifiable {
    var dayNumber: Int
    var myth: String
    var truth: String
    var practice: String
    var fuel: String
    var move: String
    var reset: String
    var videoUrl: String
    var action: String
    var liveTime: String
    var liveUrl: String
    var id: Int { dayNumber }
}

struct BellyCheckins: Codable {
    var days: [BellyDaily3Day]
    var scoreDay0: BellyScore?
    var scoreDay1: BellyScore?
    var scoreDay5: BellyScore?
}

struct BellyDaily3Day: Codable {
    var fuel: Bool
    var move: Bool
    var reset: Bool
}

struct BellyScore: Codable {
    var energy: Int
    var sleep: Int
    var cravings: Int
    var bloating: Int
    var mood: Int
}

struct BellyScoreCompare: Codable {
    var rows: [BellyScoreRow]
}

struct BellyScoreRow: Codable, Identifiable {
    var key: String
    var before: Int?
    var after: Int?
    var delta: Int?
    var id: String { key }
}

struct BellyRampGoal: Codable, Identifiable {
    var dayIndex: Int
    var subject: String
    var body: String
    var weekChallenge: String?
    var id: Int { dayIndex }
}

struct BellyGroup: Codable, Identifiable {
    var id: Int
    var title: String
    var kind: String
    var description: String?
    var dailyGoal: String?
    var joined: Bool
}

struct BellyGroupProgress: Codable {
    var groupId: Int
    var checkedToday: Bool
}

struct BellyWinner: Codable, Identifiable {
    var dayDate: String
    var winnerName: String
    var id: String { dayDate + winnerName }
}

struct BellyFeedPost: Codable, Identifiable {
    var id: Int
    var displayName: String
    var body: String
    var photoUrl: String?
    var pinned: Bool
    var likeCount: Int
    var likedByMe: Bool
    var comments: [BellyFeedComment]
}

struct BellyFeedComment: Codable, Identifiable {
    var id: Int
    var displayName: String
    var body: String
}

struct BellyFormRow: Codable, Identifiable {
    var id: Int
    var title: String
    var status: String
}

enum HubJoinOffer: String {
    case bellyReset = "belly-reset"
    case sixHabits = "six-habits"
    case memberHub = "member"
}

struct BellyResetHubView: View {
    @Bindable var auth: AuthStore
    var offer: HubJoinOffer = .bellyReset
    var onClose: () -> Void
    @State private var state: BellyResetHubState?
    @State private var forms: [BellyFormRow] = []
    @State private var feed: [BellyFeedPost] = []
    @State private var groupId: Int?
    @State private var draft = ""
    @State private var commentDraft = ""
    @State private var errorText: String?
    @State private var score = BellyScore(energy: 5, sleep: 5, cravings: 5, bloating: 5, mood: 5)
    @State private var photoItem: PhotosPickerItem?
    @State private var checkoutURL: IdentifiedURL?
    @State private var justJoined = false
    @State private var joining = false
    @Environment(\.openURL) private var openURL
    @Environment(\.scenePhase) private var scenePhase

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let errorText {
                        Text(errorText).font(.subheadline).foregroundStyle(HTTheme.muted)
                    }
                    if let state {
                        if justJoined && state.paid && offer != .sixHabits {
                            HTCard {
                                Text("You’re in!")
                                    .font(HTTheme.title)
                                    .foregroundStyle(HTTheme.forest)
                                Text("Welcome. Today’s notes and the group are open for you.")
                                    .font(.subheadline)
                                    .foregroundStyle(HTTheme.muted)
                            }
                        }
                        if offer == .sixHabits {
                            programJoinCard(state)
                        } else if state.paid {
                            statusCard(state)
                            if let day = state.todayContent, let n = state.dayNumber {
                                todayCard(state, day: day, dayNumber: n)
                            }
                            groupsCard(state)
                            scoreCard(state)
                            giveawayCard(state)
                            if !forms.isEmpty { formsCard }
                            programCard(state)
                            if let groupId {
                                feedCard(groupId)
                            }
                        } else {
                            joinCard(state)
                        }
                        Text(state.medical)
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                    } else if errorText == nil {
                        ProgressView()
                    }
                }
                .padding(16)
            }
            .background(HTTheme.cream.ignoresSafeArea())
            .navigationTitle(navigationTitle)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done", action: onClose)
                }
            }
            .task { await load() }
            .refreshable { await load() }
            .onChange(of: scenePhase) { _, phase in
                if phase == .active { Task { await load() } }
            }
            .onChange(of: checkoutURL) { _, item in
                if item == nil { Task { await load() } }
            }
            .sheet(item: $checkoutURL) { item in
                InAppSafari(url: item.url)
                    .ignoresSafeArea()
            }
            .onChange(of: photoItem) { _, item in
                Task { await postPhoto(item) }
            }
        }
    }

    private var navigationTitle: String {
        if offer == .sixHabits { return "6 Habits in 6 Weeks" }
        if state?.paid == true { return "Your reset" }
        return "The 5-Day Belly Reset"
    }

    private func joinCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            AsyncImage(url: AppConfig.apiRoot.appending(path: "belly-reset/belly-reset-hero-lifestyle.webp")) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                HTTheme.cream
            }
            .frame(height: 140)
            .clipped()
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            Text("With Lee Anne and Sara")
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.gold)
                .textCase(.uppercase)
            Text("The 5-Day Belly Reset")
                .font(HTTheme.title)
                .foregroundStyle(HTTheme.forest)
            Text("Five days with Lee Anne Chapman and Sara Graham. One myth a day, one small step, and a group of women walking it with you.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            Text("\(state.challengeRange ?? "") · $\(String(format: "%.2f", state.priceUsd ?? 9.99))")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(HTTheme.forest)
            ForEach(state.joinMyths ?? []) { day in
                VStack(alignment: .leading, spacing: 4) {
                    Text("Day \(day.dayNumber)")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(HTTheme.gold)
                    Text("“\(day.myth)”")
                        .font(.subheadline)
                        .foregroundStyle(HTTheme.forest)
                    Text("Join now to unlock")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
                .padding(.vertical, 4)
            }
            if !state.rampJoined {
                Button("Begin the two gentle weeks first") { Task { await joinRamp() } }
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(HTTheme.forest)
            }
            Button("Join the 5-Day Belly Reset, $9.99") { Task { await startCheckout("challengeHub.createChallengeCheckout") } }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity)
                .background(HTTheme.forest)
                .clipShape(Capsule())
                .disabled(joining)
            facebookLink(state.facebookGroupUrl)
        }
    }

    private func programJoinCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            Text("With Lee Anne Chapman and Sara Graham")
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.gold)
                .textCase(.uppercase)
            Text("6 Habits in 6 Weeks")
                .font(HTTheme.title)
                .foregroundStyle(HTTheme.forest)
            Text("Six weeks of one-on-one coaching to build the habits you want to keep.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            Text("Private coaching with Lee Anne Chapman and Sara Graham. Lee Anne specializes in women 40+ navigating hormonal shifts.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            programPrice(state)
            joinProgramButtons
            Text("The 6 habits (and the work underneath)")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            habitRow("Restore", "Take back ownership of your body and your story.")
            habitRow("Empower", "Build the mindset tools that make lasting change possible.")
            habitRow("Connect", "Reconnect with your body's signals and your own wisdom.")
            habitRow("Live", "Stop surviving and start truly living in your body.")
            habitRow("Align", "Align your habits with your values, not diet culture.")
            habitRow("Integrate", "Integrate sustainable practices that fit your real life.")
            habitRow("Maintain", "Build the foundation to maintain your results forever.")
            Text("What the six weeks cover")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            weekRow(1, "Discovery & Reset Foundation")
            weekRow(2, "Food Noise & Mindset Mapping")
            weekRow(3, "Hormones, Hunger & Habits")
            weekRow(4, "Movement & Energy Reset")
            weekRow(5, "Emotional Eating & Identity")
            weekRow(6, "Integration & Your Life Forward")
            Text("What 1:1 coaching includes")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            includedRow("6 private 50-minute coaching sessions with Lee Anne")
            includedRow("Personalized action plan after each session")
            includedRow("Thought work and mindset tools you keep forever")
            includedRow("Hormonal health education tailored to your stage")
            includedRow("Mindful eating strategies — no meal plans, no counting")
            includedRow("Email support between sessions")
            includedRow("Post-program follow-up and resources")
            Text("Who it's for")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            Text("Women 40+ who are tired of starting over with diets, navigating hormonal shifts like perimenopause, and ready for sustainable change with a certified health and life coach.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            Text("That's exactly who this program is designed for. If you've done the diets, the challenges, and the programs and still feel stuck, it's not because you lack willpower. It's because those approaches don't address the root cause. We do.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            Text("Understanding how your hormones affect your hunger, cravings, and mood is a core part of the program.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            Text("A few straight answers")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            faqRow("Is this a diet program?", "No. 6 Habits in 6 Weeks is a coaching program focused on the mind-body connection. We don't give you a meal plan or tell you what to eat. Instead, we work on the thoughts, beliefs, and patterns that are keeping you stuck — which is what actually creates lasting change.")
            faqRow("How are the sessions conducted?", "All sessions are conducted via Google Meet — a video call you can join from your computer, tablet, or phone. Sessions are 50 minutes and scheduled at a time that works for you.")
            faqRow("How quickly will I see results?", "Most clients notice a shift in their relationship with food and their body within the first 2–3 sessions. Lasting physical changes depend on consistency, but the mental shifts — which drive everything else — happen quickly.")
            faqRow("Is this right for me if I'm in perimenopause or menopause?", "Absolutely. Lee Anne specializes in women 40+ navigating hormonal shifts. Understanding how your hormones affect your hunger, cravings, and mood is a core part of the program.")
            joinProgramButtons
        }
    }

    private var joinProgramButtons: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button("Join 6 Habits in 6 Weeks") { Task { await startCheckout("challengeHub.createProgramCheckout") } }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity)
                .background(HTTheme.gold)
                .clipShape(Capsule())
                .disabled(joining)
            Button("Book a free call") { openURL(AppConfig.bookCallURL) }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
        }
    }

    private func programPrice(_ state: BellyResetHubState) -> some View {
        Group {
            if state.programOffer?.kind == "kickstart" {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(state.programOffer?.priceLabel ?? "$597")
                            .font(.title2.weight(.bold))
                            .foregroundStyle(HTTheme.forest)
                        Text(state.programOffer?.listPriceLabel ?? "$1,200")
                            .font(.subheadline)
                            .strikethrough()
                            .foregroundStyle(HTTheme.muted)
                    }
                    Text(state.programOffer?.challengePriceCopy ?? "Challenge price, ends Jan 29")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(HTTheme.forest)
                    Text(state.programOffer?.gentleDeadline ?? "This challenge price stays open through Friday, January 29 at 11:59 PM Mountain.")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
            } else {
                Text(state.programOffer?.priceLabel ?? "$1,200")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HTTheme.forest)
            }
        }
    }

    private func habitRow(_ word: String, _ desc: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(word).font(.subheadline.weight(.bold)).foregroundStyle(HTTheme.forest)
            Text(desc).font(.subheadline).foregroundStyle(HTTheme.muted)
        }
        .padding(.vertical, 2)
    }

    private func weekRow(_ week: Int, _ title: String) -> some View {
        Text("Week \(week): \(title)")
            .font(.subheadline)
            .foregroundStyle(HTTheme.forest)
    }

    private func includedRow(_ text: String) -> some View {
        Text(text).font(.subheadline).foregroundStyle(HTTheme.muted)
    }

    private func faqRow(_ question: String, _ answer: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(question).font(.subheadline.weight(.bold)).foregroundStyle(HTTheme.forest)
            Text(answer).font(.subheadline).foregroundStyle(HTTheme.muted)
        }
        .padding(.vertical, 2)
    }

    private func programCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            Text(state.programName ?? "6 Habits in 6 Weeks")
                .font(.headline)
                .foregroundStyle(HTTheme.forest)
            Text("Six weeks of one-on-one coaching to build the habits you want to keep.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            programPrice(state)
            Button("Join 6 Habits in 6 Weeks") { Task { await startCheckout("challengeHub.createProgramCheckout") } }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.white)
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .frame(maxWidth: .infinity)
                .background(HTTheme.gold)
                .clipShape(Capsule())
                .disabled(joining)
        }
    }

    private func statusCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            AsyncImage(url: AppConfig.apiRoot.appending(path: "photos/lee-anne-sara.jpg")) { image in
                image.resizable().scaledToFill()
            } placeholder: {
                HTTheme.cream
            }
            .frame(height: 140)
            .clipped()
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            Text("With Lee Anne and Sara")
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.gold)
                .textCase(.uppercase)
            Text(state.paid ? "Today’s reset is ready" : state.rampJoined ? "Your gentle start is underway" : "Come walk into January with us")
                .font(HTTheme.title)
                .foregroundStyle(HTTheme.forest)
            Text("We’re so glad you’re here. Start gently now, and we’ll meet you for the five days together.")
                .font(.subheadline)
                .foregroundStyle(HTTheme.muted)
            if !state.rampJoined {
                Button("Begin the two gentle weeks") { Task { await joinRamp() } }
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(HTTheme.forest)
            }
            if !state.paid, let url = URL(string: state.checkoutUrl) {
                Button("Save your seat for the five days") { openURL(url) }
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(HTTheme.forest)
                    .clipShape(Capsule())
            }
            facebookLink(state.facebookGroupUrl)
        }
    }

    private func todayCard(_ state: BellyResetHubState, day: BellyDayContent, dayNumber: Int) -> some View {
        let checks = state.checkins.days.indices.contains(dayNumber - 1) ? state.checkins.days[dayNumber - 1] : BellyDaily3Day(fuel: false, move: false, reset: false)
        return HTCard {
            Text("Day \(dayNumber)")
                .font(.caption.weight(.bold))
                .foregroundStyle(HTTheme.gold)
            Text(day.truth).font(.headline).foregroundStyle(HTTheme.forest)
            Text("A myth we can set down: \(day.myth)").font(.subheadline).foregroundStyle(HTTheme.muted)
            Text(day.action).font(.subheadline)
            if let url = URL(string: day.videoUrl), !day.videoUrl.isEmpty {
                Button("Watch today’s video") { openURL(url) }
                    .font(.subheadline.weight(.bold))
            } else {
                Text("Today’s video is coming soon.")
                    .font(.subheadline)
                    .foregroundStyle(HTTheme.muted)
            }
            Text(day.liveTime).font(.subheadline).foregroundStyle(HTTheme.muted)
            if let url = URL(string: day.liveUrl), !day.liveUrl.isEmpty {
                Button("Join us live") { openURL(url) }
                    .font(.subheadline.weight(.bold))
            } else {
                Text("The live link will be here when it’s time.")
                    .font(.subheadline)
                    .foregroundStyle(HTTheme.muted)
            }
            dailyToggle("Fuel", key: "fuel", on: checks.fuel, open: state.unlocked.fuel, day: dayNumber, paid: state.paid, detail: day.fuel)
            dailyToggle("Move", key: "move", on: checks.move, open: state.unlocked.move, day: dayNumber, paid: state.paid, detail: day.move)
            dailyToggle("Reset", key: "reset", on: checks.reset, open: state.unlocked.reset, day: dayNumber, paid: state.paid, detail: day.reset)
        }
    }

    private func dailyToggle(_ title: String, key: String, on: Bool, open: Bool, day: Int, paid: Bool, detail: String) -> some View {
        Button {
            guard open, paid else { return }
            Task { await saveDaily3(day: day, key: key, value: !on) }
        } label: {
            HStack(alignment: .top) {
                Image(systemName: on ? "checkmark.square.fill" : "square")
                    .foregroundStyle(open ? HTTheme.forest : HTTheme.muted)
                VStack(alignment: .leading) {
                    Text(open ? title : "\(title) · opens on its day").font(.subheadline.weight(.semibold))
                    Text(detail).font(.caption).foregroundStyle(HTTheme.muted)
                }
                Spacer()
            }
        }
        .buttonStyle(.plain)
        .disabled(!open || !paid)
    }

    private func groupsCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            Text("This week, together").font(.headline).foregroundStyle(HTTheme.forest)
            if let rampDay = state.rampDay, let goal = state.rampGoals.first(where: { $0.dayIndex == rampDay }) {
                Text(goal.weekChallenge ?? goal.body).font(.subheadline).foregroundStyle(HTTheme.muted)
            }
            ForEach(state.groups) { group in
                VStack(alignment: .leading, spacing: 6) {
                    Text(group.title).font(.subheadline.weight(.semibold)).foregroundStyle(HTTheme.forest)
                    Text(group.dailyGoal ?? group.description ?? "").font(.caption).foregroundStyle(HTTheme.muted)
                    HStack {
                        if !group.joined {
                            Button("Join us") { Task { await joinGroup(group.id) } }
                        } else {
                            let done = state.progress.first(where: { $0.groupId == group.id })?.checkedToday == true
                            Button(done ? "Done for today" : "I did today’s promise") { Task { await checkOff(group.id) } }
                            Button("See the group") {
                                groupId = group.id
                                Task { await loadFeed(group.id) }
                            }
                        }
                    }
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.gold)
                }
                .padding(.vertical, 4)
            }
        }
    }

    private func scoreCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            Text("How you’re feeling").font(.headline).foregroundStyle(HTTheme.forest)
            Text("A quiet 1 to 10, just for you. This is education, not medical advice.")
                .font(.caption).foregroundStyle(HTTheme.muted)
            scoreStepper("Energy", value: $score.energy)
            scoreStepper("Sleep", value: $score.sleep)
            scoreStepper("Cravings", value: $score.cravings)
            scoreStepper("Bloating", value: $score.bloating)
            scoreStepper("Mood", value: $score.mood)
            HStack {
                Button("Save how I feel today") { Task { await saveScore(state.dayNumber == nil ? "scoreDay0" : "scoreDay1") } }
                Button("Save my Day 5 notes") { Task { await saveScore("scoreDay5") } }
            }
            .font(.caption.weight(.bold))
            .foregroundStyle(HTTheme.forest)
            if let rows = state.scorecard?.rows {
                ForEach(rows) { row in
                    Text("\(row.key): \(row.before.map(String.init) ?? "—") → \(row.after.map(String.init) ?? "—")")
                        .font(.caption)
                }
            }
        }
    }

    private func scoreStepper(_ title: String, value: Binding<Int>) -> some View {
        Stepper("\(title): \(value.wrappedValue)", value: value, in: 1...10)
            .font(.subheadline)
    }

    private func giveawayCard(_ state: BellyResetHubState) -> some View {
        HTCard {
            Text("Little celebrations").font(.headline).foregroundStyle(HTTheme.forest)
            Text(state.giveawayEntries == 0
                 ? "Share with the group and you’re in today’s drawing."
                 : "You have \(state.giveawayEntries) \(state.giveawayEntries == 1 ? "entry" : "entries") so far. Share with the group and you’re in.")
                .font(.subheadline)
            if state.announcedWinners.isEmpty {
                Text("Winners will be celebrated here.").font(.caption).foregroundStyle(HTTheme.muted)
            }
            ForEach(state.announcedWinners) { winner in
                Text("Congratulations, \(winner.winnerName).").font(.caption)
            }
            if let link = state.referralLink {
                Text("Invite a friend with your link: \(link)").font(.caption).foregroundStyle(HTTheme.muted)
                Text("Friends who joined: \(state.paidReferrals)").font(.caption)
            }
        }
    }

    private var formsCard: some View {
        HTCard {
            Text("A few notes for you").font(.headline).foregroundStyle(HTTheme.forest)
            ForEach(forms) { form in
                Text(form.title).font(.subheadline)
            }
            Text("You can fill these in from Programs, whenever you’re ready.")
                .font(.caption).foregroundStyle(HTTheme.muted)
        }
    }

    private func kickstartCard(_ url: URL) -> some View {
        HTCard {
            Text("Your next six weeks").font(.headline).foregroundStyle(HTTheme.forest)
            Text("We saved a private invitation just for you.")
                .font(.subheadline)
            Button("Open your invitation") { openURL(url) }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.gold)
        }
    }

    private func feedCard(_ groupId: Int) -> some View {
        HTCard {
            Text("Our group").font(.headline).foregroundStyle(HTTheme.forest)
            facebookLink(state?.facebookGroupUrl)
            if feed.isEmpty {
                Text("Be the first to say hello. We’re right here with you.")
                    .font(.subheadline)
                    .foregroundStyle(HTTheme.muted)
            }
            TextField("What did you notice today?", text: $draft, axis: .vertical)
                .textFieldStyle(.roundedBorder)
            HStack {
                Button("Share") { Task { await sendPost(groupId) } }
                    .font(.subheadline.weight(.bold))
                PhotosPicker(selection: $photoItem, matching: .images) {
                    Text("Add a photo").font(.subheadline.weight(.bold))
                }
            }
            .foregroundStyle(HTTheme.forest)
            ForEach(feed) { post in
                VStack(alignment: .leading, spacing: 4) {
                    Text((post.pinned ? "From Lee Anne and Sara · " : "") + post.displayName)
                        .font(.caption.weight(.bold))
                        .foregroundStyle(HTTheme.gold)
                    Text(post.body).font(.subheadline)
                    if let photo = post.photoUrl, let url = URL(string: photo) {
                        AsyncImage(url: url) { image in
                            image.resizable().scaledToFit()
                        } placeholder: {
                            Color.clear.frame(height: 8)
                        }
                        .frame(maxHeight: 180)
                    }
                    HStack {
                        Button(post.likedByMe ? "Loved · \(post.likeCount)" : "Love · \(post.likeCount)") {
                            Task { await like(post.id, groupId: groupId) }
                        }
                        Button("Let us know") { Task { await report(post.id) } }
                    }
                    .font(.caption.weight(.bold))
                    ForEach(post.comments) { comment in
                        Text("\(comment.displayName): \(comment.body)").font(.caption)
                    }
                    HStack {
                        TextField("Add a kind word", text: $commentDraft)
                            .textFieldStyle(.roundedBorder)
                        Button("Send") { Task { await comment(post.id, groupId: groupId) } }
                            .font(.caption.weight(.bold))
                    }
                }
                .padding(.vertical, 6)
            }
        }
    }

    @ViewBuilder
    private func facebookLink(_ raw: String?) -> some View {
        if let raw, let url = URL(string: raw) {
            Button("Join our Facebook group") { openURL(url) }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
        }
    }

    private func load() async {
        guard auth.isSignedIn else {
            errorText = "Sign in with the email you used when you joined, and we’ll open your place here."
            return
        }
        do {
            let wasPaid = state?.paid == true
            state = try await auth.client.query("challengeHub.state")
            if !wasPaid && state?.paid == true { justJoined = true }
            forms = (try? await auth.client.query("forms.listMine")) ?? []
            errorText = nil
            if groupId == nil {
                groupId = state?.groups.first(where: { $0.joined })?.id
            }
            if let groupId { await loadFeed(groupId) }
        } catch {
            errorText = "We couldn’t open today’s notes just yet. Try again in a moment."
        }
    }

    private func loadFeed(_ id: Int) async {
        feed = (try? await auth.client.query("challengeHub.feed", input: GroupIdInput(groupId: id))) ?? []
    }

    private func startCheckout(_ path: String) async {
        joining = true
        defer { joining = false }
        guard let session: CheckoutSession = try? await auth.client.mutateEmpty(path),
              let raw = session.url,
              let url = URL(string: raw) else {
            errorText = "Checkout is taking a short pause. Please try again in a little while."
            return
        }
        checkoutURL = IdentifiedURL(url: url)
    }

    private func joinRamp() async {
        state = try? await auth.client.mutateEmpty("challengeHub.joinRamp")
    }

    private func saveDaily3(day: Int, key: String, value: Bool) async {
        _ = try? await auth.client.mutate("challengeHub.saveDaily3", input: Daily3Input(dayNumber: day, key: key, value: value)) as EmptyOk
        await load()
    }

    private func saveScore(_ which: String) async {
        _ = try? await auth.client.mutate("challengeHub.saveScorecard", input: ScoreInput(which: which, score: score)) as EmptyOk
        await load()
    }

    private func joinGroup(_ id: Int) async {
        _ = try? await auth.client.mutate("challengeHub.joinGroup", input: GroupIdInput(groupId: id)) as EmptyOk
        await load()
    }

    private func checkOff(_ id: Int) async {
        _ = try? await auth.client.mutate("challengeHub.checkOff", input: GroupIdInput(groupId: id)) as EmptyOk
        await load()
    }

    private func sendPost(_ id: Int) async {
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        _ = try? await auth.client.mutate("challengeHub.post", input: PostInput(groupId: id, body: text, photoUrl: nil)) as EmptyOk
        draft = ""
        await loadFeed(id)
        await load()
    }

    private func postPhoto(_ item: PhotosPickerItem?) async {
        guard let item, let groupId else { return }
        guard let data = try? await item.loadTransferable(type: Data.self),
              let image = UIImage(data: data),
              let jpeg = ImageJPEG.jpegData(image, compressionQuality: 0.8) else { return }
        let encoded = jpeg.base64EncodedString()
        guard let uploaded: PhotoURL = try? await auth.client.mutate(
            "challengeHub.uploadPhoto",
            input: PhotoUpload(mimeType: "image/jpeg", base64Data: encoded)
        ) else { return }
        let text = draft.trimmingCharacters(in: .whitespacesAndNewlines)
        _ = try? await auth.client.mutate(
            "challengeHub.post",
            input: PostInput(groupId: groupId, body: text.isEmpty ? "A little photo from today" : text, photoUrl: uploaded.url)
        ) as EmptyOk
        draft = ""
        photoItem = nil
        await loadFeed(groupId)
    }

    private func like(_ postId: Int, groupId: Int) async {
        _ = try? await auth.client.mutate("challengeHub.like", input: PostIdInput(postId: postId)) as LikeResult
        await loadFeed(groupId)
    }

    private func comment(_ postId: Int, groupId: Int) async {
        let text = commentDraft.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        _ = try? await auth.client.mutate("challengeHub.comment", input: CommentInput(postId: postId, body: text)) as EmptyOk
        commentDraft = ""
        await loadFeed(groupId)
    }

    private func report(_ postId: Int) async {
        _ = try? await auth.client.mutate("challengeHub.report", input: ReportInput(postId: postId, reason: "Please review this post")) as EmptyOk
    }
}

private struct GroupIdInput: Encodable { let groupId: Int }
private struct PostIdInput: Encodable { let postId: Int }
private struct Daily3Input: Encodable { let dayNumber: Int; let key: String; let value: Bool }
private struct ScoreInput: Encodable { let which: String; let score: BellyScore }
private struct PostInput: Encodable { let groupId: Int; let body: String; let photoUrl: String? }
private struct CommentInput: Encodable { let postId: Int; let body: String }
private struct ReportInput: Encodable { let postId: Int; let reason: String }
private struct PhotoUpload: Encodable { let mimeType: String; let base64Data: String }
private struct PhotoURL: Decodable { let url: String }
private struct LikeResult: Decodable { let liked: Bool }
private struct CheckoutSession: Decodable { let url: String? }
private struct EmptyOk: Decodable {
    var success: Bool?
    var fiveForFive: Bool?
}
