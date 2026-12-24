import Foundation
import Observation
import SwiftUI

@MainActor
@Observable
final class FitnessViewModel {
    var dateStr = MountainDate.today()
    var logs: [FitnessLog] = []
    var videos: [WorkoutVideo] = []
    var tab = 0
    var name = ""
    var minutes = 10
    var category = "All"
    var errorMessage: String?
    private let auth: AuthStore
    private let health: HealthKitService
    var sessionEpoch: Int { auth.sessionEpoch }

    init(auth: AuthStore, health: HealthKitService) {
        self.auth = auth
        self.health = health
    }

    var healthWorkouts: [HealthKitService.HealthWorkout] = []

    struct Session: Identifiable {
        var id: String
        var name: String
        var minutes: Int
        var fromHealth: Bool
        var log: FitnessLog?
    }

    var sessions: [Session] {
        var used = Set<UUID>()
        var rows: [Session] = []
        for log in logs {
            if let match = healthWorkouts.first(where: { !used.contains($0.id) && abs($0.minutes - log.durationMinutes) <= 2 }) {
                used.insert(match.id)
                rows.append(Session(
                    id: "log-\(log.id)",
                    name: log.exerciseName,
                    minutes: log.durationMinutes,
                    fromHealth: match.fromWatch,
                    log: log
                ))
            } else {
                rows.append(Session(
                    id: "log-\(log.id)",
                    name: log.exerciseName,
                    minutes: log.durationMinutes,
                    fromHealth: false,
                    log: log
                ))
            }
        }
        for workout in healthWorkouts where !used.contains(workout.id) && !workout.fromThisApp {
            rows.append(Session(
                id: "hk-\(workout.id.uuidString)",
                name: workout.name,
                minutes: workout.minutes,
                fromHealth: true,
                log: nil
            ))
        }
        return rows
    }

    var minutesToday: Int { sessions.reduce(0) { $0 + $1.minutes } }

    var categories: [String] {
        ["All"] + Array(Set(videos.map { $0.category ?? "Workout" })).sorted()
    }

    var filteredVideos: [WorkoutVideo] {
        category == "All" ? videos : videos.filter { ($0.category ?? "Workout") == category }
    }

    func load() async {
        errorMessage = nil
        if auth.isSignedIn {
            logs = (try? await auth.client.query("fitness.getLogs", input: DateStrInput(dateStr: dateStr))) ?? []
        } else {
            logs = GuestLocalStore.loadFitness().filter { $0.dateStr == dateStr }
        }
        healthWorkouts = await health.workouts(on: dateStr)
        publishWidgetWorkout()
        do {
            videos = try await auth.client.query("fitness.getVideos")
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func addQuick(name: String, minutes: Int) async {
        await add(name: name, minutes: minutes)
    }

    func add(name: String, minutes: Int, skipHealthSave: Bool = false) async {
        let trimmed = name.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }
        if auth.isSignedIn {
            do {
                let _: SuccessFlag = try await auth.client.mutate(
                    "fitness.addLog",
                    input: FitnessAddInput(dateStr: dateStr, exerciseName: trimmed, durationMinutes: minutes)
                )
                await health.saveWorkout(named: trimmed, minutes: minutes, on: dateStr, savedByWatch: skipHealthSave)
                await load()
            } catch {
                if !error.isCancellation { errorMessage = error.localizedDescription }
            }
            return
        }
        var all = GuestLocalStore.loadFitness()
        all.insert(
            FitnessLog(
                id: Int(Date().timeIntervalSince1970),
                dateStr: dateStr,
                exerciseName: trimmed,
                sets: 1,
                reps: 0,
                weight: 0,
                durationMinutes: minutes
            ),
            at: 0
        )
        GuestLocalStore.saveFitness(all)
        logs = all.filter { $0.dateStr == dateStr }
        await health.saveWorkout(named: trimmed, minutes: minutes, on: dateStr, savedByWatch: skipHealthSave)
        publishWidgetWorkout()
    }

    func delete(_ log: FitnessLog) async {
        if auth.isSignedIn {
            struct Del: Encodable { let id: Int; let dateStr: String }
            _ = try? await auth.client.mutate("fitness.deleteLog", input: Del(id: log.id, dateStr: dateStr)) as SuccessFlag
            await load()
            return
        }
        let all = GuestLocalStore.loadFitness().filter { $0.id != log.id }
        GuestLocalStore.saveFitness(all)
        logs = all.filter { $0.dateStr == dateStr }
        publishWidgetWorkout()
    }

    /// Writes today's latest workout into the shared widget snapshot and reloads timelines.
    func publishWidgetWorkout() {
        guard dateStr == MountainDate.today() else { return }
        if let log = logs.first {
            WidgetSync.setLatestWorkout(title: log.exerciseName, minutes: log.durationMinutes, dateStr: dateStr)
            return
        }
        if let session = sessions.first {
            WidgetSync.setLatestWorkout(title: session.name, minutes: session.minutes, dateStr: dateStr)
            return
        }
        WidgetSync.setLatestWorkout(title: nil, minutes: 0, dateStr: dateStr)
    }
}

struct FitnessView: View {
    @Bindable var model: FitnessViewModel
    @Bindable var auth: AuthStore
    @Bindable var health: HealthKitService
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @Environment(\.duoPosture) private var posture
    @State private var duoVideo: WorkoutVideo?
    @State private var elapsed = 0
    @State private var timerOn = false
    @State private var playback = YouTubeHold()

    var body: some View {
        NavigationStack {
            DuoPanes(style: .augment) {
            Group {
                if posture == .tabletop, let duoVideo {
                    openVideoStage(duoVideo, fillsTop: true)
                } else {
                    fitnessList
                }
            }
            .background(HTTheme.cream.ignoresSafeArea())
            .navigationTitle("Fitness")
            .navigationBarTitleDisplayMode(.large)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    ProfileAvatarButton(auth: auth)
                }
            }
            .navigationDestination(for: WorkoutVideo.self) { video in
                WorkoutWatchView(video: video, model: model, auth: auth, health: health)
            }
            .task(id: model.sessionEpoch) { await model.load() }
            .refreshable { await model.load() }
            .onReceive(Timer.publish(every: 1, on: .main, in: .common).autoconnect()) { _ in
                guard timerOn else { return }
                elapsed += 1
            }
            .onAppear { bindPlayback() }
            .onChange(of: duoVideo?.id) { _, _ in
                elapsed = 0
                timerOn = false
                bindPlayback()
            }
            } controls: {
                fitnessControls
            }
        }
    }

    private var fitnessList: some View {
        VStack(spacing: 0) {
                Picker("", selection: $model.tab) {
                    Text("Log").tag(0)
                    Text("Videos").tag(1)
                }
                .pickerStyle(.segmented)
                .padding(12)

                if model.tab == 0 { logTab } else { videosTab }
            }
    }

    private func bindPlayback() {
        playback.onPlayState = { playing in
            timerOn = playing
        }
    }

    private var fitnessControls: some View {
        VStack(spacing: 0) {
            if posture == .sideBySide, let duoVideo {
                openVideoStage(duoVideo, fillsTop: false)
            }
            if duoVideo != nil {
                timerBar
            }
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text("\(model.minutesToday) min today")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(HTTheme.forest)
                    HStack {
                        chip("Walk 10m", 10)
                        chip("Walk 20m", 20)
                        chip("Strength", 20)
                        chip("Stretch", 10)
                    }
                    minuteStepper
                }
                .padding(16)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(HTTheme.cream)
    }

    private func openVideoStage(_ video: WorkoutVideo, fillsTop: Bool) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(video.title)
                    .font(.headline)
                    .foregroundStyle(HTTheme.forest)
                    .lineLimit(2)
                Spacer()
                Button {
                    duoVideo = nil
                    timerOn = false
                } label: {
                    Image(systemName: "xmark")
                        .font(.caption.weight(.bold))
                        .padding(8)
                        .background(Color.white)
                        .clipShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close video")
            }
            WorkoutPlaybackStage(video: video, auth: auth, hold: playback)
                .duoStage()
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            if fillsTop { Spacer(minLength: 0) }
        }
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: fillsTop ? .infinity : nil, alignment: .top)
        .background(HTTheme.cream)
    }

    private var timerBar: some View {
        HStack(spacing: 12) {
            Text(clock(elapsed))
                .font(.title2.weight(.bold).monospacedDigit())
                .foregroundStyle(HTTheme.forest)
                .frame(minWidth: 72, alignment: .leading)
            Button(timerOn ? "Pause" : "Resume") {
                timerOn.toggle()
                if timerOn { playback.play() } else { playback.pause() }
            }
            .font(.headline)
            .foregroundStyle(HTTheme.forest)
            Spacer()
            Button("Log") {
                let mins = max(1, Int((Double(elapsed) / 60).rounded()))
                model.minutes = mins
                let title = duoVideo?.title ?? (model.name.isEmpty ? "Workout" : model.name)
                timerOn = false
                playback.pause()
                Task { await model.add(name: title, minutes: mins) }
            }
            .font(.headline)
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(HTTheme.gold)
            .foregroundStyle(.white)
            .clipShape(Capsule())
            .buttonStyle(.plain)
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(Color.white)
    }

    private var minuteStepper: some View {
        VStack(alignment: .leading, spacing: 10) {
            TextField("What did you do?", text: $model.name)
                .padding(10)
                .background(Color.white)
                .clipShape(RoundedRectangle(cornerRadius: 12))
            HStack(spacing: 10) {
                Button {
                    model.minutes = max(1, model.minutes - 5)
                } label: {
                    Image(systemName: "minus.circle.fill")
                        .font(.title2)
                        .foregroundStyle(HTTheme.forest)
                }
                TextField("", value: $model.minutes, format: .number)
                    .keyboardType(.numberPad)
                    .multilineTextAlignment(.center)
                    .font(.headline)
                    .foregroundStyle(HTTheme.forest)
                    .padding(.vertical, 8)
                    .frame(width: 56)
                    .background(Color.white)
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(HTTheme.roseBorder))
                Text("min")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(HTTheme.muted)
                Button {
                    model.minutes = min(300, model.minutes + 5)
                } label: {
                    Image(systemName: "plus.circle.fill")
                        .font(.title2)
                        .foregroundStyle(HTTheme.forest)
                }
                Spacer()
                Button("Log") {
                    let mins = min(300, max(1, model.minutes))
                    model.minutes = mins
                    Task { await model.add(name: model.name, minutes: mins); model.name = "" }
                }
                .font(.headline)
                .foregroundStyle(HTTheme.forest)
            }
        }
    }

    private func clock(_ secs: Int) -> String {
        String(format: "%d:%02d", secs / 60, secs % 60)
    }

    private var logTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack {
                    Button("←") { Task { model.dateStr = MountainDate.shift(model.dateStr, days: -1); await model.load() } }
                    Spacer()
                    Text(model.dateStr == MountainDate.today() ? "Today" : MountainDate.long(model.dateStr))
                        .font(.subheadline.weight(.semibold))
                    Spacer()
                    Button("→") { Task { model.dateStr = MountainDate.shift(model.dateStr, days: 1); await model.load() } }
                }
                .foregroundStyle(HTTheme.gold)

                Text("\(model.minutesToday) min today")
                    .font(HTTheme.title)
                    .foregroundStyle(HTTheme.forest)
                Text("Apple Watch workouts show up here. Logging in the app writes to Health only if Watch didn’t already record it.")
                    .font(.caption)
                    .foregroundStyle(HTTheme.muted)

                if !posture.isOpenDisplay {
                HStack {
                    chip("Walk 10m", 10)
                    chip("Walk 20m", 20)
                    chip("Strength", 20)
                    chip("Stretch", 10)
                }

                VStack(alignment: .leading, spacing: 10) {
                    TextField("What did you do?", text: $model.name)
                        .padding(10)
                        .background(Color.white)
                        .clipShape(RoundedRectangle(cornerRadius: 12))
                    HStack(spacing: 10) {
                        Button {
                            model.minutes = max(1, model.minutes - 5)
                        } label: {
                            Image(systemName: "minus.circle.fill")
                                .font(.title2)
                                .foregroundStyle(HTTheme.forest)
                        }
                        TextField("", value: $model.minutes, format: .number)
                            .keyboardType(.numberPad)
                            .multilineTextAlignment(.center)
                            .font(.headline)
                            .foregroundStyle(HTTheme.forest)
                            .padding(.vertical, 8)
                            .frame(width: 56)
                            .background(Color.white)
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                            .overlay(RoundedRectangle(cornerRadius: 10).stroke(HTTheme.roseBorder))
                        Text("min")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(HTTheme.muted)
                        Button {
                            model.minutes = min(300, model.minutes + 5)
                        } label: {
                            Image(systemName: "plus.circle.fill")
                                .font(.title2)
                                .foregroundStyle(HTTheme.forest)
                        }
                        Spacer()
                        Button("Log") {
                            let mins = min(300, max(1, model.minutes))
                            model.minutes = mins
                            Task { await model.add(name: model.name, minutes: mins); model.name = "" }
                        }
                        .font(.headline)
                        .foregroundStyle(HTTheme.forest)
                    }
                }
                }

                ForEach(model.sessions) { session in
                    HTCard {
                        HStack {
                            VStack(alignment: .leading) {
                                Text(session.name).font(.headline).foregroundStyle(HTTheme.forest)
                                Text(session.fromHealth ? "\(session.minutes) min · Apple Watch" : "\(session.minutes) min")
                                    .font(.caption)
                                    .foregroundStyle(HTTheme.muted)
                            }
                            Spacer()
                            if let log = session.log {
                                Button(role: .destructive) { Task { await model.delete(log) } } label: {
                                    Image(systemName: "trash")
                                }
                            }
                        }
                    }
                }
            }
            .padding(16)
        }
        .dockScrollClearance()
        .keyboardTyping()
    }

    private func chip(_ label: String, _ minutes: Int) -> some View {
        Button(label) { Task { await model.addQuick(name: label, minutes: minutes) } }
            .font(.caption.weight(.bold))
            .padding(.horizontal, 10)
            .padding(.vertical, 8)
            .background(Color.white)
            .foregroundStyle(HTTheme.forest)
            .clipShape(Capsule())
            .overlay(Capsule().stroke(HTTheme.roseBorder))
    }

    private var videosTab: some View {
        VStack(spacing: 0) {
            if model.categories.count > 1 {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack {
                        ForEach(model.categories, id: \.self) { cat in
                            Button(cat) { model.category = cat }
                                .font(.caption.weight(.bold))
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(model.category == cat ? HTTheme.forest : Color.white)
                                .foregroundStyle(model.category == cat ? Color.white : HTTheme.forest)
                                .clipShape(Capsule())
                        }
                    }
                    .padding(12)
                }
            }
            ScrollView {
                if !auth.isSignedIn {
                    Text("YouTube warmups stay open. Full follow-along workouts need a program membership.")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                        .padding(.horizontal, 16)
                        .padding(.bottom, 8)
                }
                if let err = model.errorMessage {
                    Text(err).font(.caption).foregroundStyle(.red).padding(16)
                } else if model.filteredVideos.isEmpty {
                    Text("No videos yet. Pull to refresh.")
                        .font(.subheadline)
                        .foregroundStyle(HTTheme.muted)
                        .padding(16)
                }
                LazyVGrid(columns: DuoLayout.cardColumns(horizontalSizeClass), alignment: .leading, spacing: 12) {
                    ForEach(model.filteredVideos) { video in
                        if posture.isOpenDisplay {
                            Button {
                                duoVideo = video
                            } label: {
                                videoCard(video)
                            }
                            .buttonStyle(.plain)
                            .overlay {
                                if duoVideo?.id == video.id {
                                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                                        .stroke(HTTheme.gold, lineWidth: 2)
                                }
                            }
                        } else {
                            NavigationLink(value: video) {
                                videoCard(video)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 16)
            }
            .dockScrollClearance()
        .keyboardTyping()
        }
    }

    private func videoCard(_ video: WorkoutVideo) -> some View {
        let thumb = video.resolvedThumbnailURL
        let moves = video.intervals.count
        return VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .topLeading) {
                Group {
                    if let thumb {
                        AsyncImage(url: thumb) { phase in
                            if case .success(let img) = phase {
                                img.resizable().scaledToFill()
                                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                            } else {
                                HTTheme.roseBorder
                            }
                        }
                    } else {
                        HTTheme.roseBorder
                    }
                }
                .duoStage()

                Image(systemName: "play.circle.fill")
                    .font(.system(size: 52))
                    .foregroundStyle(.white)
                    .shadow(radius: 8)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                Text((video.category ?? "Workout").uppercased())
                    .font(.caption2.weight(.bold))
                    .padding(.horizontal, 8)
                    .padding(.vertical, 4)
                    .background(.white.opacity(0.92))
                    .foregroundStyle(HTTheme.forest)
                    .clipShape(Capsule())
                    .padding(10)

                if moves > 0 {
                    Text("\(moves) moves")
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(HTTheme.gold)
                        .foregroundStyle(.white)
                        .clipShape(Capsule())
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .padding(10)
                }

                if video.isLocked {
                    Text("MEMBERS")
                        .font(.caption2.weight(.bold))
                        .padding(.horizontal, 8)
                        .padding(.vertical, 4)
                        .background(HTTheme.forest)
                        .foregroundStyle(.white)
                        .clipShape(Capsule())
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                        .padding(10)
                }
            }
            VStack(alignment: .leading, spacing: 4) {
                Text(video.title).font(.headline).foregroundStyle(HTTheme.forest)
                if let d = video.description, !d.isEmpty {
                    Text(d).font(.caption).foregroundStyle(HTTheme.muted).lineLimit(2)
                }
            }
            .padding(12)
        }
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(HTTheme.roseBorder))
    }
}

struct WorkoutWatchView: View {
    let video: WorkoutVideo
    @Bindable var model: FitnessViewModel
    @Bindable var auth: AuthStore
    @Bindable var health: HealthKitService
    @ObservedObject private var live = LiveWorkoutController.shared
    @Environment(\.verticalSizeClass) private var verticalSizeClass
    @State private var startSeconds = 0
    @State private var activeIndex = 0
    @State private var remaining = 0
    @State private var running = false
    @State private var logged = false
    @State private var playback = YouTubeHold()
    @State private var watchChosen = false

    private var intervals: [WorkoutInterval] { video.intervals }
    private var showWatchStats: Bool { live.statsAreActive }
    private var landscapeStats: Bool { verticalSizeClass == .compact && showWatchStats }

    var body: some View {
        DuoPanes(style: .split) {
            VStack(alignment: .leading, spacing: 14) {
                WorkoutPlaybackStage(
                    video: video,
                    auth: auth,
                    startSeconds: startSeconds,
                    hold: playback,
                    liveStats: showWatchStats ? live.stats : nil
                )
                    .duoStage()
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                if showWatchStats, !landscapeStats {
                    PortraitLiveStatsRow(stats: live.stats)
                }
                if let err = live.lastError, watchChosen {
                    Text(err).font(.caption).foregroundStyle(HTTheme.muted)
                }
                if let d = video.description, !d.isEmpty {
                    Text(d).font(.subheadline).foregroundStyle(HTTheme.muted)
                }
            }
            .padding(16)
        } controls: {
            VStack(alignment: .leading, spacing: 14) {
                watchStartRow
                if !intervals.isEmpty {
                    timerCard
                    Text("Lee Anne’s timestamps")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(HTTheme.muted)
                    ForEach(Array(intervals.enumerated()), id: \.element.id) { i, inv in
                        Button {
                            jump(to: i, startTimer: true)
                        } label: {
                            HStack {
                                Text(inv.startLabel)
                                    .font(.caption.weight(.bold).monospacedDigit())
                                    .foregroundStyle(HTTheme.gold)
                                    .frame(width: 44, alignment: .leading)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(inv.title).font(.subheadline.weight(.semibold)).foregroundStyle(HTTheme.forest)
                                    if let d = inv.description, !d.isEmpty {
                                        Text(d).font(.caption).foregroundStyle(HTTheme.muted)
                                    }
                                }
                                Spacer()
                                if i == activeIndex {
                                    Image(systemName: "play.fill").font(.caption).foregroundStyle(HTTheme.gold)
                                }
                            }
                            .padding(10)
                            .background(i == activeIndex ? HTTheme.cream : Color.white)
                            .clipShape(RoundedRectangle(cornerRadius: 12))
                        }
                        .buttonStyle(.plain)
                    }
                }

                Button {
                    Task { await markComplete() }
                } label: {
                    Text(logged ? "Logged" : "Mark complete")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(HTTheme.forest)
                        .foregroundStyle(.white)
                        .clipShape(RoundedRectangle(cornerRadius: 16))
                }
                .disabled(logged)
                .buttonStyle(.plain)
            }
            .padding(16)
            .dockBottomPadding()
        }
        .overlay(alignment: .trailing) {
            if landscapeStats {
                LandscapeLiveStatsStack(stats: live.stats)
                    .padding(.trailing, 12)
            }
        }
        .dockScrollClearance()
        .keyboardTyping()
        .background(HTTheme.cream.ignoresSafeArea())
        .navigationTitle(video.title)
        .navigationBarTitleDisplayMode(.inline)
        .onAppear {
            live.prepareMirroring()
            watchChosen = live.useAppleWatch
            if let first = intervals.first {
                remaining = first.durationSeconds
            }
        }
        .onReceive(Timer.publish(every: 1, on: .main, in: .common).autoconnect()) { _ in
            guard running, remaining > 0 else { return }
            remaining -= 1
            if remaining == 0 {
                if activeIndex + 1 < intervals.count {
                    jump(to: activeIndex + 1, startTimer: true)
                } else {
                    running = false
                }
            }
        }
    }

    private var watchStartRow: some View {
        HStack(alignment: .center, spacing: 12) {
            WatchStartToggle(isOn: $watchChosen, enabled: !running && live.phase == .idle)
                .onChange(of: watchChosen) { _, on in
                    live.useAppleWatch = on
                }
            Spacer(minLength: 8)
            Button(running ? "Pause" : "Start") {
                Task { await toggleStart() }
            }
            .font(.subheadline.weight(.bold))
            .foregroundStyle(HTTheme.forest)
        }
        .padding(12)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(HTTheme.roseBorder, lineWidth: 1)
        )
    }

    private var timerCard: some View {
        VStack(spacing: 8) {
            if let current = intervals[safe: activeIndex] {
                Text(current.title.uppercased())
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(HTTheme.gold)
                Text(clock(remaining))
                    .font(.system(size: 48, weight: .bold, design: .rounded))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .foregroundStyle(HTTheme.forest)
                if let next = intervals[safe: activeIndex + 1] {
                    Text("Next: \(next.title)")
                        .font(.caption)
                        .foregroundStyle(HTTheme.muted)
                }
                Button(running ? "Pause" : "Start") {
                    Task { await toggleStart() }
                }
                .font(.subheadline.weight(.bold))
                .foregroundStyle(HTTheme.forest)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(16)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private func toggleStart() async {
        if running {
            running = false
            playback.pause()
            if watchChosen { live.pauseFromPhone() }
            return
        }
        running = true
        if let current = intervals[safe: activeIndex] {
            startSeconds = current.startSeconds
        }
        playback.play()
        if watchChosen {
            live.useAppleWatch = true
            if health.hasUnaskedTypes || health.accessStatus == .notAsked {
                await health.requestAccess()
            }
            live.refreshBirthDate()
            if live.phase == .paused {
                live.resumeFromPhone()
            } else if live.phase == .idle || live.phase == .ended {
                await live.startFromPhone(activityName: video.title)
            }
        }
    }

    private func jump(to index: Int, startTimer: Bool) {
        guard intervals.indices.contains(index) else { return }
        activeIndex = index
        remaining = intervals[index].durationSeconds
        startSeconds = intervals[index].startSeconds
        running = startTimer
        if startTimer {
            Task { await ensureWatchStarted() }
        }
    }

    private func ensureWatchStarted() async {
        guard watchChosen else { return }
        live.useAppleWatch = true
        if live.phase == .idle || live.phase == .ended {
            if health.hasUnaskedTypes || health.accessStatus == .notAsked {
                await health.requestAccess()
            }
            live.refreshBirthDate()
            await live.startFromPhone(activityName: video.title)
        }
    }

    private func clock(_ secs: Int) -> String {
        String(format: "%d:%02d", secs / 60, secs % 60)
    }

    private func markComplete() async {
        let mins: Int
        if watchChosen, live.elapsedSeconds > 0 {
            mins = max(1, Int((Double(live.elapsedSeconds) / 60).rounded()))
        } else if let last = intervals.last {
            mins = max(1, Int((last.endTime + 59) / 60))
        } else {
            mins = 20
        }
        if watchChosen, live.phase == .running || live.phase == .paused || live.phase == .disconnected {
            live.endFromPhone()
        }
        let skipHealth = live.savedByWatch
        await model.add(name: video.title, minutes: mins, skipHealthSave: skipHealth)
        UserDefaults.standard.set(false, forKey: LiveWorkoutLogic.savedByWatchKey)
        live.resetAfterLog()
        logged = true
    }
}

private extension Array {
    subscript(safe index: Int) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
