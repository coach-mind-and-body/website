import SwiftUI

struct ProfileView: View {
    @Bindable var auth: AuthStore
    @Bindable var health: HealthKitService
    var onClose: (() -> Void)? = nil
    @State private var notifyOn = false
    @State private var shareWithCoach = false
    @AppStorage(LiveWorkoutLogic.liveWatchStatsEnabledKey) private var liveWatchStatsEnabled = LiveWorkoutLogic.liveWatchStatsDefault
    @State private var showLogin = false
    @State private var showDelete = false
    @State private var deleting = false
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            DuoPanes(style: .augment) {
            List {
                Section {
                    if auth.isSignedIn {
                        Text(auth.user?.name ?? "Signed in")
                            .font(.headline)
                        if let email = auth.user?.email {
                            Text(email).foregroundStyle(HTTheme.muted)
                        }
                    } else {
                        Text("On this iPhone")
                            .font(.headline)
                        Text("Sign in to sync, message Lee Anne, and save a shopping list.")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                        Button("Sign in or create account") { showLogin = true }
                    }
                    if let err = auth.errorMessage {
                        Text(err).font(.caption).foregroundStyle(.red)
                    }
                }

                if !auth.usesAdminChrome {
                Section("Health") {
                    if health.isAvailable {
                        healthStatus
                        Toggle("Live stats from Apple Watch", isOn: $liveWatchStatsEnabled)
                            .onChange(of: liveWatchStatsEnabled) { _, on in
                                LiveWorkoutController.shared.applyLiveWatchSetting(on)
                            }
                        Text("Shows heart rate and calories from your Watch during workouts. They can also appear on Apple TV.")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                        LabeledContent("Steps today", value: "\(Int(health.stepsToday))")
                        LabeledContent("Sleep last night", value: String(format: "%.1f hr", health.sleepHoursLastNight))
                        if let lb = health.weightPounds {
                            LabeledContent("Weight", value: String(format: "%.0f lb", lb))
                        }
                        Text("We read exercise, mindfulness, sleep, steps, weight, heart rate, date of birth, and cycle data if you allow it — and write workouts, heart rate, active calories, mindful sessions, and cycle days you log here back to Apple Health. Live Watch heart rate and calories stay off our servers. During a workout they can appear on your Apple TV in the same room. Cycle stays on this iPhone; Lee Anne cannot see it. We do not sell Health data. This is not a medical device.")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                        Text("Add the widget: long-press the Home Screen → tap Edit → Add Widget → Habit Tracker.")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                    } else {
                        Text("Health data is not available on this device.")
                    }
                }

                Section("Notifications") {
                    Toggle("Daily reminders", isOn: $notifyOn)
                        .onChange(of: notifyOn) { _, on in
                            Task {
                                if on {
                                    let ok = await NotificationService.requestAuthorization()
                                    if ok { await NotificationService.scheduleEveningNudge() }
                                    notifyOn = ok
                                } else {
                                    NotificationService.clearDailyReminders()
                                }
                            }
                        }
                    Text("Water, a short walk, food, and an 8:00 pm habit check-in.")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
                }

                if auth.isAdmin {
                    Section("Coach mode") {
                        Toggle("See what clients see", isOn: $auth.preferClientPreview)
                        Text(auth.preferClientPreview
                             ? "You’re seeing the same five tabs a client sees. Turn this off to get back to Inbox."
                             : "Inbox, daily habits, and You. Turn this on to look around the client app without signing out.")
                            .font(.caption)
                            .foregroundStyle(HTTheme.muted)
                    }
                }

                if auth.isSignedIn && !auth.usesAdminChrome {
                    Section("Worksheets") {
                        NavigationLink("Fillable forms") {
                            FormsListView(auth: auth)
                        }
                    }
                    Section("Coach") {
                        Toggle("Share habits with Lee Anne", isOn: $shareWithCoach)
                            .onChange(of: shareWithCoach) { _, on in
                                Task {
                                    _ = try? await auth.client.mutate(
                                        "habit.toggleShareHabits",
                                        input: ShareInput(share: on)
                                    ) as SuccessFlag
                                }
                            }
                    }
                }

                Section {
                    Link("Privacy policy", destination: AppConfig.privacyURL)
                    if auth.isSignedIn {
                        Button("Sign out", role: .destructive) { auth.signOut() }
                        Button("Delete account", role: .destructive) { showDelete = true }
                    }
                }
            }
            .dockScrollClearance()
            .keyboardTyping()
            .navigationTitle("You")
            .toolbar {
                if let onClose {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close", systemImage: "xmark", action: onClose)
                    }
                }
            }
            } controls: {
                DuoControlWell {
                    Text(auth.user?.name ?? "On this iPhone")
                        .font(.title2.weight(.semibold))
                        .foregroundStyle(HTTheme.forest)
                    if let email = auth.user?.email {
                        Text(email).foregroundStyle(HTTheme.muted)
                    }
                    if auth.isSignedIn {
                        Button("Sign out") { auth.signOut() }
                            .font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 52)
                            .foregroundStyle(.red)
                    } else {
                        Button("Sign in") { showLogin = true }
                            .font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 52)
                            .background(HTTheme.forest)
                            .foregroundStyle(.white)
                            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    }
                }
            }
            .sheet(isPresented: $showLogin) {
                LoginView(auth: auth, allowsSkip: true)
            }
            .alert("Delete account?", isPresented: $showDelete) {
                Button("Delete", role: .destructive) {
                    deleting = true
                    Task {
                        await auth.deleteAccount()
                        deleting = false
                    }
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This permanently deletes your Habit Tracker account and app data on our servers. Cycle logs stay only on this iPhone until you delete the app. This cannot be undone.")
            }
            .onChange(of: scenePhase) { _, phase in
                // Back from the Health app or Settings: show the new status right away.
                if phase == .active { Task { await health.refreshToday() } }
            }
            .task {
                await health.refreshToday()
                if UserDefaults.standard.object(forKey: NotificationService.remindersKey) != nil {
                    notifyOn = UserDefaults.standard.bool(forKey: NotificationService.remindersKey)
                } else {
                    notifyOn = await NotificationService.isAuthorized()
                }
                if auth.isSignedIn {
                    if let payload: HabitsPayload = try? await auth.client.query(
                        "habit.getUserHabits",
                        input: FromDateInput(fromDate: MountainDate.today())
                    ) {
                        shareWithCoach = payload.shareHabitsWithCoach ?? false
                    }
                }
            }
            .refreshable { await auth.restore(); await health.refreshToday() }
        }
    }
}

// MARK: - Apple Health status

private let healthAppURL = URL(string: "x-apple-health://")

extension ProfileView {
    /// The Health row: a real status instead of a button that always says "Allow".
    @ViewBuilder
    var healthStatus: some View {
        switch health.accessStatus {
        case .checking:
            HStack(spacing: 10) {
                ProgressView()
                Text("Checking Apple Health…")
                    .foregroundStyle(HTTheme.muted)
            }
        case .notAsked:
            Button("Allow Apple Health") {
                Task { await health.requestAccess() }
            }
        case .connected:
            Label {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Connected to Apple Health")
                        .font(.headline)
                    Text("Steps, sleep, and workouts fill in on their own.")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
            } icon: {
                Image(systemName: "checkmark.circle.fill")
                    .foregroundStyle(.green)
            }
            .accessibilityElement(children: .combine)
            if health.hasUnaskedTypes {
                Button("Allow new Health data") {
                    Task { await health.requestAccess() }
                }
            }
            if let healthAppURL {
                Button("Manage in the Health app") { openURL(healthAppURL) }
            }
        case .noData:
            Label {
                VStack(alignment: .leading, spacing: 2) {
                    Text("No Apple Health data yet")
                        .font(.headline)
                    Text("If you meant to share it, open the Health app, tap your picture, then Apps (under Privacy), then Habit Tracker, and turn on what you'd like to share.")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                        .fixedSize(horizontal: false, vertical: true)
                }
            } icon: {
                Image(systemName: "exclamationmark.circle.fill")
                    .foregroundStyle(.orange)
            }
            .accessibilityElement(children: .combine)
            if let healthAppURL {
                Button("Open the Health app") { openURL(healthAppURL) }
            }
        case .unavailable:
            Text("Health data is not available on this device.")
        }
    }
}
