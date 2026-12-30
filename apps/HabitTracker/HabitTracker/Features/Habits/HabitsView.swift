import SwiftUI

struct HabitsView: View {
    @Bindable var model: HabitsViewModel
    @Bindable var health: HealthKitService
    @Bindable var auth: AuthStore
    @Bindable var food: FoodViewModel
    @State private var showMindful = false
    @State private var mindfulMinutes = 2
    @State private var mindfulRemaining = 0
    @State private var mindfulRunning = false
    @State private var showForYou = false
    @State private var showLogin = false
    @FocusState private var noteFocused: Bool
    @State private var inAppURL: IdentifiedURL?
    @State private var cycle = CycleStore()
    @State private var showCycle = false
    @State private var cycleDate = MountainDate.today()
    @State private var showBellyHub = false
    @State private var hubOffer: HubJoinOffer = .bellyReset
    @State private var bellyResetPaid = false
    @State private var bellyResetStartDate = ""
    @State private var hideBellyJoinCard = false
    @State private var hideProgramJoinCard = false
    @Environment(\.openURL) private var openURL
    @Environment(CampaignStore.self) private var campaign: CampaignStore?

    var body: some View {
        NavigationStack {
            DuoPanes(style: .augment) {
            VStack(spacing: 0) {
                if !auth.isSignedIn {
                    guestBanner
                }
                Text("Today · \(MountainDate.shortMonthDay(MountainDate.today()))")
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(HTTheme.muted)
                    .textCase(.uppercase)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 16)
                    .padding(.top, 8)
                tabPicker
                if model.mainTab == 0 {
                    dailyScroll
                } else if model.mainTab == 1, model.showsChallengePane {
                    challengeScroll
                } else if model.mainTab == 3 {
                    cycleScroll
                } else {
                    HabitProgressView(model: model, auth: auth)
                }
            }
            .background(HTTheme.cream.ignoresSafeArea())
            .navigationTitle("My Daily Reset")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Label(
                        "\(model.currentStreak)-day streak",
                        systemImage: model.currentStreak >= 3 ? "flame.fill" : "flame"
                    )
                    .foregroundStyle(model.currentStreak >= 3 ? Color.orange : HTTheme.muted)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        model.showUpdates = true
                        model.showChallenges = false
                        showForYou = true
                    } label: {
                        Label(
                            "Notes from Lee Anne",
                            systemImage: model.unreadUpdateCount > 0 ? "bell.fill" : "bell"
                        )
                    }
                    .countBadge(model.unreadUpdateCount)
                }
                ToolbarItem(placement: .topBarTrailing) {
                    ProfileAvatarButton(auth: auth)
                }
            }
            .task(id: model.sessionEpoch) {
                await refreshJoinCards()
                openPendingJoinOffer()
                await model.load()
                await health.refreshToday()
                await model.syncFromHealth()
                await loadRecentCycleHealth()
            }
            .refreshable {
                await refreshJoinCards()
                await model.load()
                await health.refreshToday()
                await model.syncFromHealth()
                await loadRecentCycleHealth()
            }
            .onChange(of: health.moveMinutesToday) {
                Task { await model.syncFromHealth() }
            }
            .onChange(of: health.mindfulMinutesToday) {
                Task { await model.syncFromHealth() }
            }
            .sheet(isPresented: $showMindful) {
                mindfulSheet
            }
            .sheet(isPresented: $showForYou) {
                forYouSheet
            }
            .sheet(isPresented: $showLogin) {
                LoginView(auth: auth, allowsSkip: true)
            }
            .sheet(item: $inAppURL) { item in
                InAppSafari(url: item.url)
                    .ignoresSafeArea()
            }
            .sheet(isPresented: $showCycle) {
                CycleLogSheet(store: cycle, health: health, dateStr: cycleDate)
            }
            .sheet(isPresented: $showBellyHub) {
                BellyResetHubView(auth: auth, offer: hubOffer, onClose: {
                    showBellyHub = false
                    Task { await refreshJoinCards() }
                })
            }
            .onReceive(NotificationCenter.default.publisher(for: .mbrOpenDeepLink)) { _ in
                openPendingJoinOffer()
            }
            } controls: {
                habitControls
            }
        }
    }

    private var habitControls: some View {
        HomeOpenPane(model: model, food: food, auth: auth)
    }

    private func openPendingJoinOffer() {
        if DeepLink.pendingSixHabits {
            DeepLink.pendingSixHabits = false
            DeepLink.pendingBellyHub = false
            hubOffer = .sixHabits
            showBellyHub = true
            return
        }
        if DeepLink.pendingBellyHub {
            DeepLink.pendingBellyHub = false
            hubOffer = .bellyReset
            showBellyHub = true
        }
    }

    private var joinCardUserKey: String {
        String(auth.user?.id ?? 0)
    }

    private func joinCardKey(_ card: String) -> String {
        "mbr.join-card.\(joinCardUserKey).\(card)"
    }

    private func refreshJoinCards() async {
        guard auth.isSignedIn else {
            bellyResetPaid = false
            return
        }
        struct HubPeek: Decodable {
            var paid: Bool
            var startDate: String
        }
        guard let peek: HubPeek = try? await auth.client.query("challengeHub.state") else { return }
        bellyResetPaid = peek.paid
        bellyResetStartDate = peek.startDate
        let stored = UserDefaults.standard.string(forKey: joinCardKey("belly-reset"))
        hideBellyJoinCard = stored == peek.startDate
        hideProgramJoinCard = UserDefaults.standard.bool(forKey: joinCardKey("six-habits"))
    }

    private var joinHomeCards: some View {
        VStack(alignment: .leading, spacing: 8) {
            if !hideBellyJoinCard {
                compactJoinCard(
                    title: "The 5-Day Belly Reset",
                    detail: "A gentle five days with Lee Anne and Sara.",
                    actionLabel: "Join the challenge",
                    actionColor: HTTheme.forest
                ) {
                    hubOffer = .bellyReset
                    showBellyHub = true
                } onDismiss: {
                    UserDefaults.standard.set(bellyResetStartDate, forKey: joinCardKey("belly-reset"))
                    hideBellyJoinCard = true
                }
            }
            if !hideProgramJoinCard {
                compactJoinCard(
                    title: "6 Habits in 6 Weeks",
                    detail: "Six weeks of one-on-one coaching to build the habits you want to keep.",
                    actionLabel: "Learn more",
                    actionColor: HTTheme.gold
                ) {
                    hubOffer = .sixHabits
                    showBellyHub = true
                } onDismiss: {
                    UserDefaults.standard.set(true, forKey: joinCardKey("six-habits"))
                    hideProgramJoinCard = true
                }
            }
        }
    }

    private func compactJoinCard(
        title: String,
        detail: String,
        actionLabel: String,
        actionColor: Color,
        onOpen: @escaping () -> Void,
        onDismiss: @escaping () -> Void
    ) -> some View {
        HStack(alignment: .top, spacing: 8) {
            Button(action: onOpen) {
                VStack(alignment: .leading, spacing: 8) {
                    HStack(alignment: .top, spacing: 8) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(title).font(.subheadline.weight(.bold)).foregroundStyle(HTTheme.forest)
                            Text(detail).font(.caption).foregroundStyle(HTTheme.muted)
                        }
                        Spacer(minLength: 8)
                        Image(systemName: "chevron.right")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(actionColor)
                    }
                    Text(actionLabel)
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.white)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 7)
                        .background(actionColor)
                        .clipShape(Capsule())
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(JoinCardPressStyle())
            Button(action: onDismiss) {
                Image(systemName: "xmark")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.muted)
                    .frame(width: 28, height: 28)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Hide \(title)")
        }
        .padding(12)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(HTTheme.roseBorder, lineWidth: 1))
        .gesture(
            DragGesture(minimumDistance: 40).onEnded { value in
                if value.translation.width < -60 { onDismiss() }
            }
        )
    }

    private var bellyResetHomeCard: some View {
        Button {
            hubOffer = .memberHub
            showBellyHub = true
        } label: {
            HTCard {
                AsyncImage(url: AppConfig.apiRoot.appending(path: "photos/lee-anne-sara.jpg")) { image in
                    image.resizable().scaledToFill()
                } placeholder: {
                    HTTheme.cream
                }
                .frame(height: 120)
                .clipped()
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                Text("With Lee Anne and Sara")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.gold)
                    .textCase(.uppercase)
                Text("Come walk into January with us")
                    .font(.headline)
                    .foregroundStyle(HTTheme.forest)
                Text("A warm place for today’s myth, your Daily 3, and the women walking this with you.")
                    .font(.caption)
                    .foregroundStyle(HTTheme.muted)
            }
        }
        .buttonStyle(.plain)
    }

    private var guestBanner: some View {
        Button {
            showLogin = true
        } label: {
            HStack(spacing: 8) {
                Image(systemName: "info.circle")
                Text("Tracking on this iPhone only. Tap to sign in and sync.")
                    .font(.caption.weight(.medium))
                    .multilineTextAlignment(.leading)
                Spacer(minLength: 8)
                Text("Sign in")
                    .font(.caption.weight(.bold))
            }
            .foregroundStyle(.white)
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .frame(maxWidth: .infinity)
            .background(HTTheme.gold)
        }
        .buttonStyle(.plain)
    }

    private var tabPicker: some View {
        HStack(spacing: 4) {
            pill("Today", tag: 0)
            if model.showsChallengePane {
                pill("Challenge", tag: 1)
            }
            pill("Progress", tag: 2)
            pill("Cycle", tag: 3)
        }
        .padding(4)
        .background(Color.white)
        .clipShape(Capsule())
        .overlay(Capsule().stroke(HTTheme.roseBorder))
        .padding(.vertical, 12)
    }

    private func pill(_ title: String, tag: Int) -> some View {
        Button {
            model.mainTab = tag
            if tag == 0 {
                Task { await model.selectDay(MountainDate.today()) }
            }
            if tag == 2 {
                Task { await model.load() }
            }
        } label: {
            Text(title)
                .font(.caption.weight(.bold))
                .padding(.horizontal, 12)
                .padding(.vertical, 8)
                .background(model.mainTab == tag ? HTTheme.forest : Color.clear)
                .foregroundStyle(model.mainTab == tag ? Color.white : HTTheme.muted)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    private var cycleScroll: some View {
        ScrollView {
            CycleCard(store: cycle, logDate: $cycleDate, showLog: $showCycle) { month in
                Task { await mergeCycleHealth(around: month) }
            }
            .padding(16)
        }
        .dockScrollClearance()
            .keyboardTyping()
    }

    private func loadRecentCycleHealth() async {
        cycle.load()
        let dates = cycle.historyDates(months: 12)
        guard let first = dates.first, let last = dates.last else { return }
        let fromHealth = await health.menstrualBleeding(from: first, to: last)
        cycle.mergeHealth(fromHealth)
    }

    private func mergeCycleHealth(around month: String) async {
        let days = MountainDate.monthDays(month)
        guard let first = days.first, let last = days.last else { return }
        let fromHealth = await health.menstrualBleeding(from: first, to: last)
        cycle.mergeHealth(fromHealth)
    }

    private var dailyScroll: some View {
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let campaign, campaign.calendar != nil {
                        CampaignHomeCard(store: campaign)
                    }
                    if bellyResetPaid {
                        bellyResetHomeCard
                    }
                    healthStrip
                    habitsCard
                    if auth.isSignedIn && !bellyResetPaid {
                        joinHomeCards
                    }
                }
                .padding(16)
            }
            .dockScrollClearance()
            .keyboardTyping()
            .onChange(of: model.notesExpanded) { _, open in
                scrollOpen(proxy, to: "notes", open: open)
            }
            .onChange(of: model.victoriesExpanded) { _, open in
                scrollOpen(proxy, to: "victories", open: open)
            }
        }
    }

    private func scrollOpen(_ proxy: ScrollViewProxy, to id: String, open: Bool) {
        guard open else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.22) {
            withAnimation(.easeInOut(duration: 0.35)) {
                proxy.scrollTo(id, anchor: UnitPoint(x: 0.5, y: 0.12))
            }
        }
    }

    private var challengeScroll: some View {
        Group {
            if model.todayChallenge?.enrolled == true {
                ChallengeExperience(model: model, inAppURL: $inAppURL)
            } else {
                VStack(spacing: 12) {
                    Text("The 5-Day No Processed Food Challenge")
                        .font(.headline)
                        .foregroundStyle(HTTheme.forest)
                    Text("Sign in with the email you used to join, and this tab becomes home base.")
                        .font(.subheadline)
                        .foregroundStyle(HTTheme.muted)
                        .multilineTextAlignment(.center)
                }
                .padding(24)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            }
        }
    }

    private var forYouSheet: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    if let insight = model.insight, let headline = insight.headline {
                        HTCard {
                            Text("This week").font(.caption2.weight(.bold)).foregroundStyle(HTTheme.gold).textCase(.uppercase)
                            Text(headline).font(.headline).foregroundStyle(HTTheme.forest)
                            if let body = insight.body { Text(body).font(.subheadline).foregroundStyle(HTTheme.muted) }
                        }
                    }
                    updatesSection
                    challengeChips
                    challengesSection
                }
                .padding(16)
            }
            .background(HTTheme.cream.ignoresSafeArea())
            .navigationTitle("For you")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { showForYou = false }
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private var updatesSection: some View {
        Group {
            if !model.updates.isEmpty {
                Button {
                    model.showUpdates.toggle()
                } label: {
                    HStack {
                        Image(systemName: "megaphone.fill").foregroundStyle(HTTheme.gold)
                        Text("From Lee Anne")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(HTTheme.forest)
                        Text("(\(model.unreadUpdateCount))")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                        Spacer()
                        Text(model.showUpdates ? "−" : "+")
                            .font(.headline)
                            .foregroundStyle(HTTheme.muted)
                    }
                    .padding(14)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 18))
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(HTTheme.roseBorder))
                }
                .buttonStyle(.plain)

                if model.showUpdates {
                    ForEach(model.visibleUpdates) { update in
                        updateCard(update)
                    }
                }
            }
        }
    }

    private func updateCard(_ update: AppUpdate) -> some View {
        HTCard {
            HStack {
                Text(update.title).font(.headline).foregroundStyle(HTTheme.forest)
                Spacer()
                if !model.dismissedUpdateIds.contains(update.id) {
                    Button("Dismiss") { model.dismissUpdate(update.id) }
                        .font(.caption.weight(.bold))
                        .foregroundStyle(HTTheme.muted)
                }
            }
            Text(update.message).font(.subheadline).foregroundStyle(HTTheme.muted)
            if let vid = YouTubeID.parse(update.videoUrl) {
                YouTubePlayer(videoId: vid)
            }
        }
    }

    private var challengeChips: some View {
        Group {
            if !model.featuredChallenges.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(model.featuredChallenges) { challenge in
                            let joined = model.userChallenge(for: challenge.id) != nil
                            let done = model.challengeDoneToday(challenge)
                            Button {
                                Task { await model.tapChallengeChip(challenge) }
                            } label: {
                                HStack(spacing: 6) {
                                    Image(systemName: "target")
                                    Text("\(done ? "✓ " : joined ? "" : "+ ")\(challenge.title)")
                                    if challenge.linkedPodcastSlug != nil {
                                        Image(systemName: "headphones")
                                    }
                                }
                                .font(.caption.weight(.bold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(done ? Color.green.opacity(0.12) : Color.white)
                                .foregroundStyle(HTTheme.forest)
                                .clipShape(Capsule())
                                .overlay(
                                    Capsule().stroke(done ? Color.green.opacity(0.4) : joined ? HTTheme.gold : HTTheme.roseBorder)
                                )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
        }
    }

    private var challengesSection: some View {
        Group {
            if !model.challenges.isEmpty {
                Button {
                    model.showChallenges.toggle()
                } label: {
                    HStack {
                        Image(systemName: "target").foregroundStyle(HTTheme.gold)
                        Text("All challenges")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(HTTheme.forest)
                        Spacer()
                        Text(model.showChallenges ? "−" : "+")
                            .font(.headline)
                            .foregroundStyle(HTTheme.muted)
                    }
                    .padding(14)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 18))
                    .overlay(RoundedRectangle(cornerRadius: 18).stroke(HTTheme.roseBorder))
                }
                .buttonStyle(.plain)

                if model.showChallenges {
                    HStack(spacing: 4) {
                        challengeFilter("Active", tag: 0)
                        challengeFilter("Completed", tag: 1)
                    }
                    .padding(4)
                    .background(Color.white)
                    .clipShape(Capsule())

                    let rows = model.filteredChallenges(completed: model.challengeTab == 1)
                    if rows.isEmpty {
                        Text(model.challengeTab == 1 ? "No completed challenges yet. Keep going!" : "You’ve completed all active challenges!")
                            .font(.subheadline)
                            .foregroundStyle(HTTheme.muted)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                    }
                    ForEach(rows) { challenge in
                        challengeCard(challenge)
                    }
                }
            }
        }
    }

    private func challengeFilter(_ title: String, tag: Int) -> some View {
        Button {
            model.challengeTab = tag
        } label: {
            Text(title)
                .font(.caption.weight(.bold))
                .padding(.horizontal, 16)
                .padding(.vertical, 6)
                .background(model.challengeTab == tag ? HTTheme.forest : Color.clear)
                .foregroundStyle(model.challengeTab == tag ? Color.white : HTTheme.muted)
                .clipShape(Capsule())
        }
        .buttonStyle(.plain)
    }

    private func challengeCard(_ challenge: Challenge) -> some View {
        let joined = model.userChallenge(for: challenge.id) != nil
        let done = model.challengeDoneToday(challenge)
        let pct = model.challengePercent(challenge)
        return HTCard {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(challenge.title).font(.headline).foregroundStyle(HTTheme.forest)
                    if let d = challenge.description { Text(d).font(.caption).foregroundStyle(HTTheme.muted) }
                }
                Spacer()
                if !joined {
                    Button("Join") { Task { await model.join(challenge) } }
                        .font(.caption.weight(.bold))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(HTTheme.gold)
                        .foregroundStyle(.white)
                        .clipShape(Capsule())
                } else {
                    Text(done ? "Done today" : "Joined")
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(done ? Color.green.opacity(0.2) : HTTheme.roseBorder)
                        .clipShape(Capsule())
                }
            }
            if joined {
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text("\(model.challengeProgress(challenge)) of \(challenge.durationDays ?? 7) days")
                        Spacer()
                        Text("\(pct)%")
                    }
                    .font(.caption.weight(.bold))
                    .foregroundStyle(HTTheme.muted)
                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule().fill(HTTheme.roseBorder)
                            Capsule().fill(HTTheme.gold).frame(width: geo.size.width * CGFloat(pct) / 100)
                        }
                    }
                    .frame(height: 8)
                    if let start = challenge.startDate, MountainDate.today() < start {
                        Text("Starts \(start). Check-off opens that morning.")
                            .font(.subheadline.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .foregroundStyle(HTTheme.muted)
                    } else if pct < 100 {
                        Button(done ? "Completed for today" : "Complete for today") {
                            Task { await model.toggleChallenge(challenge) }
                        }
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(done ? Color.clear : HTTheme.gold)
                        .foregroundStyle(done ? HTTheme.gold : Color.white)
                        .overlay(RoundedRectangle(cornerRadius: 12).stroke(HTTheme.gold))
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    } else {
                        Text("Challenge completed")
                            .font(.subheadline.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 10)
                            .background(Color.green.opacity(0.18))
                            .foregroundStyle(HTTheme.forest)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                    }
                }
            }
        }
    }

    private var healthStrip: some View {
        let steps = Int(health.stepsToday.rounded())
        let move = Int(health.moveMinutesToday.rounded())
        let sleep = health.sleepHoursLastNight
        let hasAny = steps > 0 || move > 0 || sleep > 0
        return Group {
            if hasAny || health.accessStatus == .connected {
                HStack(spacing: 8) {
                    healthChip("Steps", steps.formatted())
                    healthChip("Move", "\(move)m")
                    healthChip("Sleep", sleep > 0 ? String(format: "%.1fh", sleep) : "—")
                }
            } else if health.accessStatus == .notAsked || health.accessStatus == .noData {
                Text("Apple Health can fill steps, move, and sleep here. Turn it on in You.")
                    .font(.caption)
                    .foregroundStyle(HTTheme.muted)
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 16))
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(HTTheme.roseBorder))
            }
        }
    }

    private func healthChip(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label.uppercased())
                .font(.caption2.weight(.bold))
                .foregroundStyle(HTTheme.muted)
            Text(value)
                .font(.headline)
                .foregroundStyle(HTTheme.forest)
                .minimumScaleFactor(0.7)
                .lineLimit(1)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(HTTheme.roseBorder))
    }

    private var habitsCard: some View {
        HTCard {
            VStack(alignment: .leading, spacing: 2) {
                Text("Today’s checklist").font(.headline).foregroundStyle(HTTheme.forest)
                Text("Tap what you did. Meals fill protein. Apple Health fills move and sleep. Edit a past day on Progress.")
                    .font(.caption)
                    .foregroundStyle(HTTheme.muted)
            }

            if model.isLoading && model.habits.isEmpty {
                ProgressView().frame(maxWidth: .infinity).padding(.top, 20)
            }

            ForEach(model.checklistHabits) { habit in
                habitRow(habit)
            }

            DisclosureGroup(isExpanded: $model.notesExpanded) {
                TextField("How are you feeling today?", text: $model.noteDraft, axis: .vertical)
                    .lineLimit(3...6)
                    .padding(10)
                    .background(HTTheme.cream)
                    .clipShape(RoundedRectangle(cornerRadius: 12))
                    .focused($noteFocused)
                Button {
                    noteFocused = false
                    Task { await model.saveNote() }
                } label: {
                    Text(model.noteSaving ? "Saving…" : model.noteSaved ? "Saved" : "Save note")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(HTTheme.gold)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                }
                .disabled(model.noteSaving)
                .buttonStyle(.plain)
            } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Daily notes").font(.headline).foregroundStyle(HTTheme.forest)
                    Text("A few lines about \(MountainDate.friendly(model.dateStr))")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .tint(HTTheme.forest)
            .id("notes")

            DisclosureGroup(isExpanded: $model.victoriesExpanded) {
                Text("Write three things that went right — even small ones.")
                    .font(.caption)
                    .foregroundStyle(HTTheme.muted)
                    .padding(.top, 4)
                TextField("Win 1 — walked, hit protein, paused a craving", text: $model.win1)
                    .textFieldStyle(.roundedBorder)
                TextField("Win 2", text: $model.win2)
                    .textFieldStyle(.roundedBorder)
                TextField("Win 3", text: $model.win3)
                    .textFieldStyle(.roundedBorder)
                if let err = model.victoriesError {
                    Text(err).font(.caption).foregroundStyle(.red)
                }
                Button {
                    Task { await model.saveVictories() }
                } label: {
                    Text(model.victoriesSaving ? "Saving…" : model.victoriesSaved ? "Saved" : "Save victories")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(HTTheme.gold)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                }
                .disabled(model.victoriesSaving)
                .buttonStyle(.plain)
            } label: {
                VStack(alignment: .leading, spacing: 2) {
                    Text("3 victories").font(.headline).foregroundStyle(HTTheme.forest)
                    Text(filledWins == 0 ? "What did you do right today?" : "\(filledWins)/3 wins logged")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .tint(HTTheme.forest)
            .id("victories")


        }
    }

    private var mindfulSheet: some View {
        NavigationStack {
            VStack(spacing: 20) {
                Text("Mindful minutes")
                    .font(HTTheme.title)
                    .foregroundStyle(HTTheme.forest)
                Text("This session is saved to Apple Health when you finish.")
                    .font(.subheadline)
                    .foregroundStyle(HTTheme.muted)
                    .multilineTextAlignment(.center)
                if mindfulRunning {
                    Text("\(mindfulRemaining / 60):\(String(format: "%02d", mindfulRemaining % 60))")
                        .font(.system(size: 48, weight: .bold, design: .rounded))
                        .foregroundStyle(HTTheme.forest)
                    Button("End early & save") {
                        Task {
                            let elapsed = max(1, mindfulMinutes * 60 - mindfulRemaining)
                            await model.startMindfulSession(minutes: max(1, Int((Double(elapsed) / 60.0).rounded(.up))))
                            stopMindful()
                        }
                    }
                    .font(.headline)
                    .foregroundStyle(HTTheme.gold)
                } else {
                    Picker("Minutes", selection: $mindfulMinutes) {
                        Text("1 min").tag(1)
                        Text("2 min").tag(2)
                        Text("5 min").tag(5)
                        Text("10 min").tag(10)
                    }
                    .pickerStyle(.segmented)
                    Button("Begin") {
                        mindfulRemaining = mindfulMinutes * 60
                        mindfulRunning = true
                        tickMindful()
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(HTTheme.forest)
                }
                Spacer()
            }
            .padding(24)
            .background(HTTheme.cream.ignoresSafeArea())
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { stopMindful() }
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func tickMindful() {
        Task {
            while mindfulRunning, mindfulRemaining > 0 {
                try? await Task.sleep(for: .seconds(1))
                if !mindfulRunning { return }
                mindfulRemaining -= 1
            }
            if mindfulRunning, mindfulRemaining <= 0 {
                await model.startMindfulSession(minutes: mindfulMinutes)
                stopMindful()
            }
        }
    }

    private func stopMindful() {
        mindfulRunning = false
        showMindful = false
    }

    private func habitRow(_ habit: Habit) -> some View {
        let done = model.isCompleted(habit)
        let mealMacro = HabitsViewModel.isMealMacroHabit(habit.title)
        let showStepper = habit.isNumeric && !mealMacro && !HabitsViewModel.isMoveHabit(habit.title)
        let showCheck = !habit.isNumeric && !mealMacro
        let card = VStack(alignment: .leading, spacing: 8) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(habit.title)
                        .font(.headline)
                        .foregroundStyle(done ? Color.white : HTTheme.forest)
                    if let how = habitHowTo(habit) {
                        Text(how).font(.caption).foregroundStyle(done ? Color.white.opacity(0.85) : HTTheme.muted)
                    } else if let d = habit.description, !d.isEmpty {
                        Text(d).font(.caption).foregroundStyle(done ? Color.white.opacity(0.85) : HTTheme.muted)
                    }
                    if let cap = model.healthCaption(for: habit) {
                        Text(cap)
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(done ? Color.white.opacity(0.9) : HTTheme.gold)
                    }
                }
                Spacer()
                if showStepper {
                    let val = model.numericValue(habit)
                    Stepper("", value: Binding(
                        get: { model.numericValue(habit) },
                        set: { new in model.applyNumericLocally(habit, value: new) }
                    ), in: 0...500)
                    .labelsHidden()
                    .tint(done ? .white : HTTheme.forest)
                    Text("\(val)")
                        .font(.headline.monospacedDigit())
                        .foregroundStyle(done ? Color.white : HTTheme.forest)
                } else if showCheck {
                    if habit.title.lowercased().contains("mindful") {
                        Button("Start") {
                            showMindful = true
                        }
                        .font(.caption.weight(.bold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(done ? Color.white.opacity(0.25) : Color.white)
                        .foregroundStyle(done ? Color.white : HTTheme.forest)
                        .clipShape(Capsule())
                        .buttonStyle(.plain)
                    }
                    Image(systemName: done ? "checkmark.circle.fill" : "circle")
                        .font(.title2)
                        .foregroundStyle(done ? Color.white : HTTheme.muted)
                }
            }
            if HabitsViewModel.isMoveHabit(habit.title) {
                let mins = Int(health.moveMinutesToday.rounded())
                let goal = max(habit.targetValue ?? 20, 1)
                let pct = min(1, Double(mins) / Double(goal))
                ProgressView(value: pct)
                    .tint(done ? Color.white : HTTheme.gold)
                Text("\(mins) of \(goal) min today")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(done ? Color.white : HTTheme.muted)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            } else if habit.isNumeric || mealMacro {
                let val = model.numericValue(habit)
                let target = max(habit.targetValue ?? 1, 1)
                let pct = min(1, Double(val) / Double(target))
                ProgressView(value: pct)
                    .tint(done ? Color.white : HTTheme.gold)
                Text(habitAmountLine(habit, val: val, goal: target))
                    .font(.caption.weight(.bold))
                    .foregroundStyle(done ? Color.white : HTTheme.muted)
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
        }
        .padding(14)
        .background(done ? HTTheme.gold : HTTheme.cream)
        .clipShape(RoundedRectangle(cornerRadius: 16))

        if mealMacro || showStepper {
            return AnyView(card)
        }
        return AnyView(
            Button {
                Task { await model.toggle(habit) }
            } label: {
                card
            }
            .buttonStyle(.plain)
        )
    }

    private func habitHowTo(_ habit: Habit) -> String? {
        let t = habit.title.lowercased()
        if t.contains("protein") { return "Fills in from meals you log." }
        if t.contains("fiber") { return "Fills in from meals you log." }
        if HabitsViewModel.isMoveHabit(habit.title) {
            if health.moveMinutesToday > 0 || health.stepsToday > 0 { return nil }
            return "A walk, a class, or anything that gets you moving."
        }
        if t.contains("mindful") { return "Even one quiet minute counts. Tap Start to begin." }
        if t.contains("sleep") {
            if health.sleepHoursLastNight > 0 { return nil }
            return "Apple Health can mark this after a restful night."
        }
        if t.contains("water") { return "What you drank today." }
        return nil
    }

    private func habitAmountLine(_ habit: Habit, val: Int, goal: Int) -> String {
        let unit = habit.unit ?? ""
        let t = habit.title.lowercased()
        if t.contains("protein") || t.contains("fiber") {
            return "\(val)g so far · \(goal)g for the day"
        }
        if !unit.isEmpty {
            return "\(val) of \(goal) \(unit) today"
        }
        return "\(val) of \(goal) today"
    }

    private var filledWins: Int {
        [model.win1, model.win2, model.win3].filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }.count
    }
}

private struct JoinCardPressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.72 : 1)
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
    }
}

/// Open inner display beside the checklist. Compact never builds this pane.
private struct HomeOpenPane: View {
    @Bindable var model: HabitsViewModel
    @Bindable var food: FoodViewModel
    var auth: AuthStore
    @State private var meal = "lunch"
    @State private var showLog = false
    @State private var showScan = false
    @State private var nextSession: ProgramSession?
    @State private var sessionProgram = ""

    private var total: Int { max(model.checklistHabits.count, 1) }
    private var progress: Double { min(1, Double(model.doneCount) / Double(total)) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 16) {
                    ZStack {
                        Circle()
                            .stroke(HTTheme.roseBorder, lineWidth: 10)
                        Circle()
                            .trim(from: 0, to: progress)
                            .stroke(HTTheme.gold, style: StrokeStyle(lineWidth: 10, lineCap: .round))
                            .rotationEffect(.degrees(-90))
                        Text("\(model.doneCount) of \(total)")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(HTTheme.forest)
                            .multilineTextAlignment(.center)
                    }
                    .frame(width: 108, height: 108)
                    .accessibilityLabel("\(model.doneCount) of \(total) habits today")
                    VStack(alignment: .leading, spacing: 6) {
                        Text("\(model.currentStreak)-day streak")
                            .font(.title3.weight(.semibold))
                            .foregroundStyle(HTTheme.forest)
                        weekDots
                    }
                }

                HTCard {
                    Text("Food today")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(HTTheme.gold)
                    Text("\(food.proteinTotal)g protein · \(food.calorieTotal) cal so far")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(HTTheme.forest)
                    Button {
                        showLog = true
                    } label: {
                        Text("Log food")
                            .font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 52)
                            .background(HTTheme.forest)
                            .foregroundStyle(.white)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                    .buttonStyle(.plain)
                    Button {
                        showScan = true
                    } label: {
                        Text("Scan my written log")
                            .font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 48)
                            .background(Color.white)
                            .foregroundStyle(HTTheme.forest)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            .overlay(RoundedRectangle(cornerRadius: 16).stroke(HTTheme.roseBorder))
                    }
                    .buttonStyle(.plain)
                }

                if let nextSession, let when = nextSession.scheduledAt {
                    if !sessionProgram.isEmpty {
                        Text(sessionProgram)
                            .font(.caption.weight(.bold))
                            .foregroundStyle(HTTheme.gold)
                    }
                    NextSessionCard(when: when, joinURL: nextSession.joinURL)
                } else {
                    Text("No session on the calendar.")
                        .foregroundStyle(HTTheme.muted)
                }
            }
            .padding(16)
        }
        .background(HTTheme.cream)
        .task {
            await food.loadLogs()
            await loadSession()
        }
        .sheet(isPresented: $showLog) {
            LogFoodSheet(food: food, meal: $meal)
        }
        .sheet(isPresented: $showScan) {
            WrittenLogScanSheet(food: food)
        }
    }

    private var weekDots: some View {
        let today = MountainDate.today()
        let start = MountainDate.shift(today, days: -MountainDate.weekdayIndex(today))
        let labels = ["S", "M", "T", "W", "T", "F", "S"]
        return HStack(spacing: 6) {
            ForEach(0..<7, id: \.self) { index in
                let day = MountainDate.shift(start, days: index)
                let done = model.completedDateStrs.contains(day)
                VStack(spacing: 4) {
                    Circle()
                        .fill(done ? HTTheme.gold : HTTheme.roseBorder)
                        .frame(width: 12, height: 12)
                    Text(labels[index])
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(HTTheme.muted)
                }
                .accessibilityLabel("\(labels[index]) \(done ? "done" : "open")")
            }
        }
    }

    private func loadSession() async {
        guard auth.isSignedIn else {
            nextSession = nil
            return
        }
        let hub: ProgramHub? = try? await auth.client.query(
            "reclaimHub.myHub",
            cachePolicy: .reloadIgnoringLocalCacheData
        )
        let soonest = hub?.programs
            .compactMap { program -> (ProgramSession, String)? in
                guard let session = program.nextUpcomingSession() else { return nil }
                return (session, program.label)
            }
            .sorted { ($0.0.scheduledAt ?? .distantFuture) < ($1.0.scheduledAt ?? .distantFuture) }
            .first
        nextSession = soonest?.0
        sessionProgram = soonest?.1 ?? ""
    }
}
