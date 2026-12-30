import Foundation
import Observation

@MainActor
@Observable
final class HabitsViewModel {
    var dateStr = MountainDate.today()
    var habits: [Habit] = []
    var logs: [HabitLog] = []
    var notes: [DailyNote] = []
    var isLoading = false
    var errorMessage: String?
    var noteDraft = ""
    var notesExpanded = false
    var noteSaving = false
    var noteSaved = false
    var mainTab = 0
    var weekAnchor = MountainDate.today()

    var challenges: [Challenge] = []
    var userChallenges: [UserChallenge] = []
    var challengeLogs: [ChallengeLog] = []
    var showChallenges = false
    var challengeTab = 0
    var todayChallenge: ChallengeTodayPayload?
    var journalNoticed = ""
    var journalGlad = ""
    var journalHard = ""
    var journalSaving = false
    var selectedChallengeDate = MountainDate.today()
    var showChallengeGuides = false
    var shareHabitsWithCoach = false

    var updates: [AppUpdate] = []
    var dismissedUpdateIds: [Int] = GuestLocalStore.loadDismissedUpdates()
    var showUpdates = false
    var showDismissedUpdates = false

    var insight: WeeklyInsight?
    var win1 = ""
    var win2 = ""
    var win3 = ""
    var victoriesExpanded = false
    var victoriesSaving = false
    var victoriesSaved = false
    var victoriesError: String?
    var confettiBurst = 0

    var checklistHabits: [Habit] {
        Self.dedupeChecklist(habits.filter { !Self.isVictoryHabit($0.title) })
    }

    var showsChallengePane: Bool { !challenges.isEmpty }

    func openChallengePane() async {
        if challenges.isEmpty {
            await loadDashboard()
        }
        if showsChallengePane {
            mainTab = 1
        }
    }

    nonisolated static func isVictoryHabit(_ title: String) -> Bool {
        let t = title.trimmingCharacters(in: .whitespaces).lowercased()
        return t.contains("3 win") || t.contains("three win") || t.contains("3 victories")
            || t.contains("victory list") || t == "write 3 wins" || t == "write 3 wins tonight"
    }

    nonisolated static func isProteinHabit(_ title: String) -> Bool {
        title.lowercased().contains("protein")
    }

    nonisolated static func isFiberHabit(_ title: String) -> Bool {
        title.lowercased().contains("fiber")
    }

    nonisolated static func isMealMacroHabit(_ title: String) -> Bool {
        isProteinHabit(title) || isFiberHabit(title)
    }

    nonisolated static func isMoveHabit(_ title: String) -> Bool {
        let t = title.lowercased()
        return t.contains("move")
            || t.contains("exercise")
            || t.contains("workout")
            || (t.contains("walk") && !t.contains("mindful"))
    }

    nonisolated static func isWaterHabit(_ title: String) -> Bool {
        let t = title.lowercased()
        return t.contains("water") || t.contains("hydrate")
    }

    nonisolated static func isSleepHabit(_ title: String) -> Bool {
        title.lowercased().contains("sleep")
    }

    nonisolated static func isMindfulHabit(_ title: String) -> Bool {
        title.lowercased().contains("mindful")
    }

    /// Collapse lookalikes: Hydrate + Water, Move Body + Move 10+, two proteins, etc.
    nonisolated static func familyKey(_ title: String) -> String? {
        if isProteinHabit(title) { return "protein" }
        if isFiberHabit(title) { return "fiber" }
        if isMoveHabit(title) { return "move" }
        if isWaterHabit(title) { return "water" }
        if isSleepHabit(title) { return "sleep" }
        if isMindfulHabit(title) { return "mindful" }
        return nil
    }

    nonisolated static func dedupeChecklist(_ habits: [Habit]) -> [Habit] {
        let ordered = habits.sorted { ($0.order ?? 0) < ($1.order ?? 0) }
        func preferNumeric(_ key: String) -> Bool {
            key == "protein" || key == "fiber" || key == "water"
        }
        var chosen: [String: Habit] = [:]
        for h in ordered {
            guard let key = familyKey(h.title) else { continue }
            if let existing = chosen[key] {
                if preferNumeric(key), h.isNumeric, !existing.isNumeric { chosen[key] = h }
                else if !preferNumeric(key), !h.isNumeric, existing.isNumeric { chosen[key] = h }
            } else {
                chosen[key] = h
            }
        }
        var seen = Set<String>()
        var out: [Habit] = []
        for h in ordered {
            if let key = familyKey(h.title) {
                if seen.contains(key) { continue }
                if let pick = chosen[key] { out.append(pick) }
                seen.insert(key)
                continue
            }
            out.append(h)
        }
        return out
    }

    var progressMonth = MountainDate.today()
    var progressDay: String?
    var progressFood: [CalorieLog] = []

    private let auth: AuthStore
    private let health: HealthKitService
    private var didMergeGuest = false
    private var skipHealthWrite = false
    @ObservationIgnored private var numericSaveTasks: [Int: Task<Void, Never>] = [:]
    var sessionEpoch: Int { auth.sessionEpoch }

    init(auth: AuthStore, health: HealthKitService) {
        self.auth = auth
        self.health = health
    }

    func log(for habitId: Int, on day: String? = nil) -> HabitLog? {
        let day = day ?? dateStr
        return logs.first { $0.userHabitId == habitId && $0.dateStr == day }
    }

    func isCompleted(_ habit: Habit, on day: String? = nil) -> Bool {
        log(for: habit.id, on: day)?.completed == true
    }

    func numericValue(_ habit: Habit, on day: String? = nil) -> Int {
        log(for: habit.id, on: day)?.numericValue ?? 0
    }

    var doneCount: Int {
        checklistHabits.filter { isCompleted($0) }.count
    }

    var completedDateStrs: Set<String> {
        let ids = Set(habits.map(\.id))
        return Set(logs.filter { $0.completed && ids.contains($0.userHabitId) }.map(\.dateStr))
    }

    var currentStreak: Int {
        var streak = 0
        var day = MountainDate.today()
        let done = completedDateStrs
        while true {
            if done.contains(day) {
                streak += 1
                day = MountainDate.shift(day, days: -1)
            } else if day == MountainDate.today() {
                day = MountainDate.shift(day, days: -1)
            } else {
                break
            }
        }
        return streak
    }

    var bestStreak: Int {
        let done = completedDateStrs.sorted()
        guard !done.isEmpty else { return currentStreak }
        var best = 1
        var run = 1
        for i in 1..<done.count {
            if MountainDate.shift(done[i - 1], days: 1) == done[i] {
                run += 1
                best = max(best, run)
            } else {
                run = 1
            }
        }
        return max(best, currentStreak)
    }

    var weekDays: [String] {
        (-3...3).map { MountainDate.shift(weekAnchor, days: $0) }
    }

    var visibleUpdates: [AppUpdate] {
        if showDismissedUpdates { return updates }
        return updates.filter { !dismissedUpdateIds.contains($0.id) }
    }

    var unreadUpdateCount: Int {
        updates.filter { !dismissedUpdateIds.contains($0.id) }.count
    }

    func userChallenge(for challengeId: Int) -> UserChallenge? {
        userChallenges.first { $0.challengeId == challengeId }
    }

    func challengePercent(_ challenge: Challenge) -> Int {
        let days = max(challenge.durationDays ?? 7, 1)
        return min(100, Int((Double(challengeProgress(challenge)) / Double(days) * 100).rounded()))
    }

    func challengeDoneToday(_ challenge: Challenge) -> Bool {
        guard let uc = userChallenge(for: challenge.id) else { return false }
        let today = MountainDate.today()
        if let start = challenge.startDate, today < start { return false }
        if let end = challenge.endDate, today > end { return false }
        return challengeLogs.contains { $0.userChallengeId == uc.id && $0.dateStr == today }
    }

    func challengeProgress(_ challenge: Challenge) -> Int {
        guard let uc = userChallenge(for: challenge.id) else { return 0 }
        let inWindow = challengeLogs.filter { log in
            guard log.userChallengeId == uc.id else { return false }
            if let start = challenge.startDate, log.dateStr < start { return false }
            if let end = challenge.endDate, log.dateStr > end { return false }
            return true
        }
        return Set(inWindow.map(\.dateStr)).count
    }

    var featuredChallenges: [Challenge] {
        let joined = challenges.filter { userChallenge(for: $0.id) != nil }
        let featured = challenges.filter { $0.isFeatured == true || userChallenge(for: $0.id) != nil }
        if !featured.isEmpty { return Array(featured.prefix(3)) }
        if !joined.isEmpty { return Array(joined.prefix(3)) }
        return Array(challenges.prefix(2))
    }

    func filteredChallenges(completed: Bool) -> [Challenge] {
        challenges.filter { challengePercent($0) == 100 ? completed : !completed }
    }

    func load() async {
        isLoading = true
        defer { isLoading = false }
        if auth.isSignedIn {
            await mergeGuestIfNeeded()
            do {
                let lookback = mainTab == 2 ? -400 : -21
                let from = MountainDate.shift(MountainDate.today(), days: lookback)
                let payload: HabitsPayload = try await auth.client.query(
                    "habit.getUserHabits",
                    input: FromDateInput(fromDate: from)
                )
                habits = payload.habits.filter { $0.isActive != false }
                logs = payload.logs
                notes = payload.notes ?? []
                shareHabitsWithCoach = payload.shareHabitsWithCoach ?? false
                noteDraft = notes.first(where: { $0.dateStr == dateStr })?.note ?? ""
                publishWidget()
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
        } else {
            await loadGuest()
        }
        await loadDashboard()
        if !auth.isSignedIn {
            await syncProteinFromMeals()
        }
    }

    func onFoodLogged() async {
        let previous = currentStreak
        if auth.isSignedIn {
            await load()
        } else {
            await loadGuest()
        }
        await syncProteinFromMeals()
        publishWidget()
        celebrateStreakIfIncreased(from: previous)
    }

    func celebrate() {
        confettiBurst += 1
    }

    func celebrateStreakIfIncreased(from previous: Int) {
        if currentStreak > previous && currentStreak > 0 {
            celebrate()
        }
    }

    func syncProteinFromMeals() async {
        let meals: [CalorieLog]
        if auth.isSignedIn {
            meals = (try? await auth.client.query("calories.getLogs", input: DateStrInput(dateStr: dateStr))) ?? []
        } else {
            meals = GuestLocalStore.loadCalories().filter { $0.dateStr == dateStr }
        }
        let proteinGrams = meals.reduce(0) { $0 + $1.protein }
        let fiberGrams = meals.reduce(0) { $0 + $1.fiber }
        await applyMealMacro(keyword: "protein", grams: proteinGrams)
        await applyMealMacro(keyword: "fiber", grams: fiberGrams)
    }

    private func applyMealMacro(keyword: String, grams: Int) async {
        guard let habit = habits.first(where: { $0.title.lowercased().contains(keyword) && $0.isNumeric }) else { return }
        if numericValue(habit) != grams {
            await setNumeric(habit, value: grams, reload: false, celebrate: false)
        }
    }

    func loadDashboard() async {
        challenges = (try? await auth.client.query("challenges.getActiveChallenges")) ?? []
        if let payload: UserChallengesPayload = try? await auth.client.query(
            "challenges.getUserChallenges",
            input: DeviceIdInput(deviceId: AppConfig.deviceId)
        ) {
            userChallenges = payload.challenges
            challengeLogs = payload.logs ?? []
        }
        if let today: ChallengeTodayPayload = try? await auth.client.query(
            "challenges.getToday",
            input: DeviceIdInput(deviceId: AppConfig.deviceId)
        ) {
            todayChallenge = today
            let keep = selectedChallengeDate
            if today.week?.contains(where: { $0.dateStr == keep }) == true {
                applyChallengeJournal(for: keep)
            } else {
                selectedChallengeDate = today.today?.dateStr ?? MountainDate.today()
                applyChallengeJournal(for: selectedChallengeDate)
            }
            await NotificationService.scheduleChallengeNudges(enrolled: today.enrolled)
        } else {
            todayChallenge = nil
        }
        updates = (try? await auth.client.query("appUpdates.getUpdates")) ?? []
        if !showsChallengePane, mainTab == 1 {
            mainTab = 0
        }
        if auth.isSignedIn {
            insight = try? await auth.client.query("habit.getWeeklyInsight")
        } else {
            insight = nil
        }
        await loadVictories()
        publishWidget()
    }

    private func loadGuest() async {
        var stored = GuestLocalStore.loadHabits()
        if stored.isEmpty {
            let templates: [Habit] = (try? await auth.client.query("habit.getTemplates")) ?? []
            stored = templates.map {
                Habit(
                    id: $0.id,
                    title: $0.title,
                    description: $0.description,
                    type: $0.type,
                    targetValue: $0.targetValue,
                    unit: $0.unit,
                    isActive: true,
                    order: $0.order
                )
            }
            GuestLocalStore.saveHabits(stored)
        }
        habits = stored
        logs = GuestLocalStore.loadLogs()
        notes = GuestLocalStore.loadNotes()
        noteDraft = notes.first(where: { $0.dateStr == dateStr })?.note ?? ""
        publishWidget()
    }

    private func mergeGuestIfNeeded() async {
        guard !didMergeGuest else { return }
        didMergeGuest = true
        _ = try? await auth.client.mutate(
            "challenges.mergeGuestData",
            input: DeviceIdInput(deviceId: AppConfig.deviceId)
        ) as SuccessFlag
        _ = try? await auth.client.mutate(
            "habit.mergeGuestVictories",
            input: DeviceIdInput(deviceId: AppConfig.deviceId)
        ) as SuccessFlag
    }

    func toggle(_ habit: Habit, on day: String? = nil, celebrate: Bool = true) async {
        if Self.isMealMacroHabit(habit.title) { return }
        let day = day ?? dateStr
        let previous = currentStreak
        let current = log(for: habit.id, on: day)
        let next = !(current?.completed ?? false)
        patchLog(habitId: habit.id, day: day, completed: next, numeric: current?.numericValue)
        if !auth.isSignedIn {
            upsertGuestLog(habitId: habit.id, day: day, completed: next, numeric: current?.numericValue)
            if next, !skipHealthWrite { await writeHealthIfNeeded(habit, on: day) }
            if celebrate { celebrateStreakIfIncreased(from: previous) }
            return
        }
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "habit.toggleLog",
                input: ToggleLogInput(
                    userHabitId: habit.id,
                    dateStr: day,
                    completed: next,
                    numericValue: current?.numericValue
                )
            )
            if next, !skipHealthWrite { await writeHealthIfNeeded(habit, on: day) }
            if celebrate { celebrateStreakIfIncreased(from: previous) }
        } catch {
            patchLog(habitId: habit.id, day: day, completed: current?.completed ?? false, numeric: current?.numericValue)
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func startMindfulSession(minutes: Int) async {
        await health.saveMindfulSession(minutes: Double(minutes), on: dateStr)
        skipHealthWrite = true
        defer { skipHealthWrite = false }
        if let habit = habits.first(where: { $0.title.lowercased().contains("mindful") }) {
            await completeFromHealth(habit, numeric: habit.isNumeric ? minutes : nil)
        }
    }

    private func writeHealthIfNeeded(_ habit: Habit, on day: String) async {
        let key = habit.title.lowercased()
        if key.contains("mindful") {
            let mins = habit.isNumeric ? max(numericValue(habit, on: day), 1) : 1
            await health.saveMindfulSession(minutes: Double(mins), on: day)
        }
    }

    func applyNumericLocally(_ habit: Habit, value: Int, on day: String? = nil) {
        let day = day ?? dateStr
        let completed = value >= (habit.targetValue ?? 0)
        patchLog(habitId: habit.id, day: day, completed: completed, numeric: value)
        if !auth.isSignedIn {
            upsertGuestLog(habitId: habit.id, day: day, completed: completed, numeric: value)
        }
        numericSaveTasks[habit.id]?.cancel()
        numericSaveTasks[habit.id] = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(280))
            guard !Task.isCancelled else { return }
            await self?.persistNumeric(habit, value: value, on: day)
        }
    }

    func setNumeric(_ habit: Habit, value: Int, on day: String? = nil, reload: Bool = true, celebrate: Bool = true) async {
        let day = day ?? dateStr
        let previous = currentStreak
        let completed = value >= (habit.targetValue ?? 0)
        patchLog(habitId: habit.id, day: day, completed: completed, numeric: value)
        await persistNumeric(habit, value: value, on: day, celebrate: celebrate, previousStreak: previous)
        if reload == false { return }
    }

    private func persistNumeric(
        _ habit: Habit,
        value: Int,
        on day: String? = nil,
        celebrate: Bool = true,
        previousStreak: Int? = nil
    ) async {
        let day = day ?? dateStr
        let completed = value >= (habit.targetValue ?? 0)
        let previous = previousStreak ?? currentStreak
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "habit.toggleLog",
                    input: ToggleLogInput(
                        userHabitId: habit.id,
                        dateStr: day,
                        completed: completed,
                        numericValue: value
                    )
                )
                if celebrate { celebrateStreakIfIncreased(from: previous) }
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            return
        }
        upsertGuestLog(habitId: habit.id, day: day, completed: completed, numeric: value)
        if celebrate { celebrateStreakIfIncreased(from: previous) }
    }

    private func patchLog(habitId: Int, day: String, completed: Bool, numeric: Int?) {
        if let i = logs.firstIndex(where: { $0.userHabitId == habitId && $0.dateStr == day }) {
            logs[i].completed = completed
            logs[i].numericValue = numeric
        } else {
            logs.append(HabitLog(id: nil, userHabitId: habitId, dateStr: day, completed: completed, numericValue: numeric))
        }
        publishWidget()
    }

    private func upsertGuestLog(habitId: Int, day: String, completed: Bool, numeric: Int?) {
        var all = GuestLocalStore.loadLogs()
        if let i = all.firstIndex(where: { $0.userHabitId == habitId && $0.dateStr == day }) {
            all[i].completed = completed
            all[i].numericValue = numeric
        } else {
            all.append(HabitLog(id: Int(Date().timeIntervalSince1970), userHabitId: habitId, dateStr: day, completed: completed, numericValue: numeric))
        }
        GuestLocalStore.saveLogs(all)
        logs = all
        publishWidget()
    }

    func saveNote() async {
        noteSaving = true
        noteSaved = false
        defer { noteSaving = false }
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "habit.saveDailyNote",
                    input: SaveNoteInput(dateStr: dateStr, note: noteDraft)
                )
                notes = notes.filter { $0.dateStr != dateStr } + [DailyNote(dateStr: dateStr, note: noteDraft)]
                noteSaved = true
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            return
        }
        var all = GuestLocalStore.loadNotes()
        if let i = all.firstIndex(where: { $0.dateStr == dateStr }) {
            all[i].note = noteDraft
        } else {
            all.append(DailyNote(dateStr: dateStr, note: noteDraft))
        }
        GuestLocalStore.saveNotes(all)
        notes = all
        noteSaved = true
    }

    func healthCaption(for habit: Habit) -> String? {
        let key = habit.title.lowercased()
        if Self.isMoveHabit(habit.title) {
            let mins = Int(health.moveMinutesToday.rounded())
            let steps = Int(health.stepsToday.rounded())
            if mins > 0 && steps > 0 { return "\(mins) min · \(steps.formatted()) steps" }
            if mins > 0 { return "\(mins) min from Apple Health" }
            if steps > 0 { return "\(steps.formatted()) steps today" }
            return nil
        }
        if key.contains("mindful") {
            let mins = Int(health.mindfulMinutesToday.rounded())
            return mins > 0 ? "\(mins) mindful min from Apple Health" : nil
        }
        if key.contains("sleep") {
            guard health.sleepHoursLastNight > 0 else { return nil }
            return String(format: "%.1fh last night from Apple Health", health.sleepHoursLastNight)
        }
        return nil
    }

    func syncFromHealth() async {
        await health.refreshToday()
        guard dateStr == MountainDate.today() else { return }
        for habit in habits {
            let key = habit.title.lowercased()
            if key.contains("move"), health.moveBodyMet {
                let minutes = max(Int(health.moveMinutesToday.rounded()), habit.targetValue ?? 20)
                await completeFromHealth(habit, numeric: habit.isNumeric ? minutes : nil)
            } else if key.contains("mindful"), health.mindfulMet {
                let minutes = max(Int(health.mindfulMinutesToday.rounded()), 1)
                await completeFromHealth(habit, numeric: habit.isNumeric ? minutes : nil)
            } else if key.contains("sleep"), health.restfulSleepMet {
                let hours = Int(health.sleepHoursLastNight.rounded())
                await completeFromHealth(habit, numeric: habit.isNumeric ? hours : nil)
            }
        }
        publishWidget()
    }

    private func completeFromHealth(_ habit: Habit, numeric: Int?) async {
        if habit.isNumeric, let numeric {
            if numericValue(habit) >= numeric && isCompleted(habit) { return }
            await setNumeric(habit, value: max(numeric, numericValue(habit)), celebrate: false)
            return
        }
        if !isCompleted(habit) {
            await toggle(habit, celebrate: false)
        }
    }

    func selectDay(_ day: String) async {
        dateStr = day
        noteDraft = notes.first(where: { $0.dateStr == dateStr })?.note ?? ""
        await loadVictories()
        await syncProteinFromMeals()
    }

    func shiftWeek(_ delta: Int) {
        weekAnchor = MountainDate.shift(weekAnchor, days: delta * 7)
    }

    func join(_ challenge: Challenge) async {
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "challenges.joinChallenge",
                input: JoinChallengeInput(challengeId: challenge.id, deviceId: AppConfig.deviceId)
            )
            await loadDashboard()
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func tapChallengeChip(_ challenge: Challenge) async {
        if userChallenge(for: challenge.id) == nil {
            await join(challenge)
            return
        }
        if !challengeDoneToday(challenge) {
            await toggleChallenge(challenge)
            return
        }
        showChallenges = true
    }

    var selectedChallengeDay: ChallengeWeekDay? {
        todayChallenge?.week?.first { $0.dateStr == selectedChallengeDate }
    }

    var challengeJournalHasText: Bool {
        !journalNoticed.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || !journalGlad.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || !journalHard.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    func selectChallengeDay(_ dateStr: String) {
        selectedChallengeDate = dateStr
        applyChallengeJournal(for: dateStr)
    }

    func applyChallengeJournal(for dateStr: String) {
        if let day = todayChallenge?.week?.first(where: { $0.dateStr == dateStr }) {
            journalNoticed = day.journal?.noticed ?? ""
            journalGlad = day.journal?.glad ?? ""
            journalHard = day.journal?.hard ?? ""
            return
        }
        journalNoticed = todayChallenge?.journal?.noticed ?? ""
        journalGlad = todayChallenge?.journal?.glad ?? ""
        journalHard = todayChallenge?.journal?.hard ?? ""
    }

    func saveTodayJournal() async {
        guard let today = todayChallenge, let ucid = today.userChallengeId else { return }
        let dateStr = selectedChallengeDay?.dateStr ?? today.today?.dateStr
        guard let dateStr else { return }
        journalSaving = true
        defer { journalSaving = false }
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "challenges.saveJournal",
                input: SaveChallengeJournalInput(
                    userChallengeId: ucid,
                    dateStr: dateStr,
                    noticed: journalNoticed,
                    glad: journalGlad,
                    hard: journalHard,
                    deviceId: AppConfig.deviceId
                )
            )
            await loadDashboard()
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func toggleTodayChallenge() async {
        guard let today = todayChallenge, let ucid = today.userChallengeId else { return }
        let dayDate = selectedChallengeDay?.dateStr ?? today.today?.dateStr
        guard let dayDate else { return }
        if selectedChallengeDay?.isFuture == true { return }
        let next = !(selectedChallengeDay?.done ?? today.today?.done ?? false)
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "challenges.toggleChallengeLog",
                input: ToggleChallengeLogInput(
                    userChallengeId: ucid,
                    dateStr: dayDate,
                    completed: next,
                    deviceId: AppConfig.deviceId
                )
            )
            await loadDashboard()
            if next { celebrate() }
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func toggleChallenge(_ challenge: Challenge) async {
        if let start = challenge.startDate, MountainDate.today() < start {
            errorMessage = "This challenge starts \(start). Check-off opens that morning."
            return
        }
        guard let uc = userChallenge(for: challenge.id) else { return }
        let today = MountainDate.today()
        let next = !challengeDoneToday(challenge)
        do {
            let _: SuccessFlag = try await auth.client.mutate(
                "challenges.toggleChallengeLog",
                input: ToggleChallengeLogInput(
                    userChallengeId: uc.id,
                    dateStr: today,
                    completed: next,
                    deviceId: AppConfig.deviceId
                )
            )
            await loadDashboard()
            if next { celebrate() }
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func dismissUpdate(_ id: Int) {
        if !dismissedUpdateIds.contains(id) {
            dismissedUpdateIds.append(id)
            GuestLocalStore.saveDismissedUpdates(dismissedUpdateIds)
        }
    }

    func loadVictories() async {
        if auth.isSignedIn {
            let from = MountainDate.shift(MountainDate.today(), days: -30)
            let rows: [VictoryList] = (try? await auth.client.query(
                "habit.getVictoryLists",
                input: VictoryQueryInput(fromDate: from, deviceId: AppConfig.deviceId)
            )) ?? []
            applyVictory(rows.first { $0.dateStr == dateStr })
            return
        }
        applyVictory(GuestLocalStore.loadVictories().first { $0.dateStr == dateStr })
    }

    private func applyVictory(_ row: VictoryList?) {
        win1 = row?.win1 ?? ""
        win2 = row?.win2 ?? ""
        win3 = row?.win3 ?? ""
    }

    func saveVictories() async {
        victoriesSaving = true
        victoriesSaved = false
        victoriesError = nil
        defer { victoriesSaving = false }
        do {
            if auth.isSignedIn {
                struct SavedId: Decodable { var id: Int? }
                let _: SavedId = try await auth.client.mutate(
                    "habit.saveVictoryList",
                    input: SaveVictoryInput(
                        dateStr: dateStr,
                        win1: win1,
                        win2: win2,
                        win3: win3,
                        deviceId: AppConfig.deviceId
                    )
                )
            }
            var all = GuestLocalStore.loadVictories()
            if let i = all.firstIndex(where: { $0.dateStr == dateStr }) {
                all[i].win1 = win1
                all[i].win2 = win2
                all[i].win3 = win3
            } else {
                all.append(VictoryList(dateStr: dateStr, win1: win1, win2: win2, win3: win3))
            }
            GuestLocalStore.saveVictories(all)
            victoriesSaved = true
            victoriesExpanded = true
        } catch {
            if !error.isCancellation { victoriesError = error.localizedDescription }
        }
    }

    func openProgressDay(_ day: String) async {
        progressDay = day
        if auth.isSignedIn {
            progressFood = (try? await auth.client.query("calories.getLogs", input: DateStrInput(dateStr: day))) ?? []
        } else {
            progressFood = GuestLocalStore.loadCalories().filter { $0.dateStr == day }
        }
    }

    func youtubeId(from url: String?) -> String? {
        guard let url, !url.isEmpty else { return nil }
        let pattern = #"(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^\"&?\/\s]{11})"#
        guard let regex = try? NSRegularExpression(pattern: pattern, options: .caseInsensitive),
              let match = regex.firstMatch(in: url, range: NSRange(url.startIndex..., in: url)),
              let range = Range(match.range(at: 1), in: url)
        else { return nil }
        return String(url[range])
    }

    /// Always snapshots Mountain-time today so a past-day edit cannot freeze the widget on yesterday.
    func publishWidget() {
        let today = MountainDate.today()
        let previous = WidgetSnapshotStore.load()
        let next = checklistHabits.first { log(for: $0.id, on: today)?.completed != true }
        let proteinHabit = checklistHabits.first { $0.isNumeric && Self.isProteinHabit($0.title) }
        let proteinFromHabit = proteinHabit.map { numericValue($0, on: today) } ?? 0
        let protein = proteinFromHabit > 0 ? proteinFromHabit : previous.proteinGrams
        let waterHabit = checklistHabits.first { Self.isWaterHabit($0.title) }
        let meals = calorieTotals(on: today)
        let workout = latestWorkout(on: today, previous: previous)
        let done = checklistHabits.filter { isCompleted($0, on: today) }.count
        WidgetSync.publish(
            WidgetSnapshot(
                dateStr: today,
                habitsDone: done,
                habitsTotal: checklistHabits.count,
                proteinGrams: protein > 0 ? protein : meals.protein,
                proteinGoal: proteinHabit?.targetValue ?? 100,
                nextHabitTitle: next?.title,
                updatedAt: Date(),
                stepsToday: Int(health.stepsToday.rounded()),
                moveMinutes: Int(health.moveMinutesToday.rounded()),
                sleepHours: health.sleepHoursLastNight,
                challengeEnrolled: todayChallenge?.enrolled == true,
                challengeBeforeStart: todayChallenge?.beforeStart == true,
                challengeDayN: todayChallenge?.today?.n ?? 0,
                challengeDayTitle: todayChallenge?.today?.title ?? "",
                challengeIsLive: todayChallenge?.today?.format == "live",
                challengeDone: todayChallenge?.today?.done == true,
                challengeName: todayChallenge?.title ?? "",
                calories: meals.calories > 0 ? meals.calories : previous.calories,
                waterAmount: waterHabit.map { numericValue($0, on: today) } ?? previous.waterAmount,
                waterGoal: waterHabit?.targetValue ?? previous.waterGoal,
                waterUnit: waterHabit?.unit ?? previous.waterUnit,
                latestWorkoutTitle: workout.title,
                latestWorkoutMinutes: workout.minutes,
                latestWorkoutDateStr: workout.dateStr,
                weightPounds: health.weightPounds ?? previous.weightPounds
            )
        )
    }

    private func calorieTotals(on day: String) -> (calories: Int, protein: Int) {
        let meals: [CalorieLog]
        if auth.isSignedIn {
            meals = []
        } else {
            meals = GuestLocalStore.loadCalories().filter { $0.dateStr == day }
        }
        return (meals.reduce(0) { $0 + $1.calories }, meals.reduce(0) { $0 + $1.protein })
    }

    private func latestWorkout(on day: String, previous: WidgetSnapshot) -> (title: String?, minutes: Int, dateStr: String) {
        if !auth.isSignedIn {
            if let log = GuestLocalStore.loadFitness().first(where: { $0.dateStr == day }) {
                return (log.exerciseName, log.durationMinutes, day)
            }
        }
        if previous.latestWorkoutDateStr == day, let title = previous.latestWorkoutTitle, !title.isEmpty {
            return (title, previous.latestWorkoutMinutes, day)
        }
        return (nil, 0, "")
    }
}

enum WidgetGuestSync {
    /// Rebuilds the widget snapshot from on-device guest logs after a notification action.
    static func publishFromLocalStores() {
        let today = MountainDate.today()
        let previous = WidgetSnapshotStore.load()
        let habits = HabitsViewModel.dedupeChecklist(
            GuestLocalStore.loadHabits().filter { $0.isActive != false && !HabitsViewModel.isVictoryHabit($0.title) }
        )
        let logs = GuestLocalStore.loadLogs()
        func log(for habitId: Int) -> HabitLog? {
            logs.first { $0.userHabitId == habitId && $0.dateStr == today }
        }
        let done = habits.filter { log(for: $0.id)?.completed == true }.count
        let next = habits.first { log(for: $0.id)?.completed != true }
        let proteinHabit = habits.first { $0.isNumeric && HabitsViewModel.isProteinHabit($0.title) }
        let waterHabit = habits.first { HabitsViewModel.isWaterHabit($0.title) }
        let meals = GuestLocalStore.loadCalories().filter { $0.dateStr == today }
        let workout = GuestLocalStore.loadFitness().first { $0.dateStr == today }
        WidgetSync.publish(
            WidgetSnapshot(
                dateStr: today,
                habitsDone: done,
                habitsTotal: habits.count,
                proteinGrams: proteinHabit.flatMap { log(for: $0.id)?.numericValue } ?? meals.reduce(0) { $0 + $1.protein },
                proteinGoal: proteinHabit?.targetValue ?? previous.proteinGoal,
                nextHabitTitle: next?.title,
                updatedAt: Date(),
                stepsToday: previous.stepsToday,
                moveMinutes: previous.moveMinutes,
                sleepHours: previous.sleepHours,
                challengeEnrolled: previous.challengeEnrolled,
                challengeBeforeStart: previous.challengeBeforeStart,
                challengeDayN: previous.challengeDayN,
                challengeDayTitle: previous.challengeDayTitle,
                challengeIsLive: previous.challengeIsLive,
                challengeDone: previous.challengeDone,
                challengeName: previous.challengeName,
                calories: meals.reduce(0) { $0 + $1.calories },
                waterAmount: waterHabit.flatMap { log(for: $0.id)?.numericValue } ?? previous.waterAmount,
                waterGoal: waterHabit?.targetValue ?? previous.waterGoal,
                waterUnit: waterHabit?.unit ?? previous.waterUnit,
                latestWorkoutTitle: workout?.exerciseName,
                latestWorkoutMinutes: workout?.durationMinutes ?? 0,
                latestWorkoutDateStr: workout == nil ? "" : today,
                weightPounds: previous.weightPounds
            )
        )
    }
}
