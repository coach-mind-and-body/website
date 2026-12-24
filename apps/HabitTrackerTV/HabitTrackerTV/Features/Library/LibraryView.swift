import SwiftUI

@MainActor
@Observable
final class LibraryViewModel {
    var videos: [WorkoutVideo] = []
    var category = "All"
    var errorMessage: String?
    var isLoading = false

    var categories: [String] {
        ["All"] + Array(Set(videos.map { $0.category ?? "Workout" })).sorted()
    }

    var filteredVideos: [WorkoutVideo] {
        category == "All" ? videos : videos.filter { ($0.category ?? "Workout") == category }
    }

    func load(auth: AuthStore) async {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            videos = try await auth.client.query("fitness.getVideos", cachePolicy: .reloadIgnoringLocalCacheData)
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }
}

struct LibraryView: View {
    @Bindable var auth: AuthStore
    @Bindable var library: LibraryViewModel
    @Bindable var statsListener: WatchStatsListener
    @Binding var demoMode: Bool
    var onPlay: (WorkoutVideo, Bool) -> Void
    var onSignIn: () -> Void

    var body: some View {
        ZStack {
            MBRTheme.cream.ignoresSafeArea()
            VStack(alignment: .leading, spacing: 28) {
                header
                controls
                if library.isLoading && library.videos.isEmpty {
                    ProgressView("Loading workouts…")
                        .tint(MBRTheme.forest)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    videoGrid
                }
            }
            .padding(.horizontal, 72)
            .padding(.vertical, 48)
        }
        .task(id: auth.sessionEpoch) {
            await library.load(auth: auth)
        }
    }

    private var header: some View {
        HStack(alignment: .firstTextBaseline) {
            VStack(alignment: .leading, spacing: 8) {
                Text("Mind & Body Reset")
                    .font(MBRTheme.serif)
                    .foregroundStyle(MBRTheme.forest)
                Text("Follow-along workouts for the living room.")
                    .font(.title3)
                    .foregroundStyle(MBRTheme.muted)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 6) {
                Text(auth.isSignedIn ? (auth.user?.name ?? auth.user?.email ?? "Signed in") : "Guest")
                    .font(.headline)
                    .foregroundStyle(MBRTheme.forest)
                Text(statsListener.statusText)
                    .font(.caption)
                    .foregroundStyle(MBRTheme.muted)
            }
        }
    }

    private var controls: some View {
        HStack(spacing: 20) {
            Toggle(isOn: $demoMode) {
                Text("Demo / Preview")
                    .font(.headline)
                    .foregroundStyle(MBRTheme.forest)
            }
            .toggleStyle(.switch)
            .frame(width: 420)

            if auth.isSignedIn {
                Button("Sign out") { auth.signOut() }
            } else {
                Button("Sign in", action: onSignIn)
                    .buttonStyle(.borderedProminent)
                    .tint(MBRTheme.forest)
            }

            Spacer()

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 12) {
                    ForEach(library.categories, id: \.self) { cat in
                        Button(cat) { library.category = cat }
                            .buttonStyle(.bordered)
                            .tint(library.category == cat ? MBRTheme.forest : MBRTheme.muted)
                    }
                }
            }
        }
    }

    private var videoGrid: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                if demoMode {
                    previewCard
                }

                if !auth.isSignedIn {
                    MembershipPromptView(auth: auth, signedInWithoutMembership: false, onSignIn: onSignIn)
                } else if library.filteredVideos.contains(where: \.isLocked) {
                    Text("Locked cards need an active or completed program. Admins can play every Stream workout.")
                        .font(.headline)
                        .foregroundStyle(MBRTheme.muted)
                }

                if let err = library.errorMessage {
                    Text(err)
                        .font(.headline)
                        .foregroundStyle(MBRTheme.strong)
                }

                LazyVGrid(columns: [GridItem(.adaptive(minimum: 420), spacing: 28)], spacing: 28) {
                    ForEach(library.filteredVideos) { video in
                        Button {
                            onPlay(video, false)
                        } label: {
                            videoCard(video)
                        }
                        .buttonStyle(.card)
                    }
                }

                if library.filteredVideos.isEmpty && !demoMode {
                    Text("No workouts yet. Turn on Demo / Preview to try the TV player before videos are uploaded.")
                        .font(.title3)
                        .foregroundStyle(MBRTheme.muted)
                }
            }
            .padding(.bottom, 40)
        }
    }

    private var previewCard: some View {
        Button {
            onPlay(DemoWorkout.video, true)
        } label: {
            HStack(spacing: 28) {
                RoundedRectangle(cornerRadius: 20, style: .continuous)
                    .fill(MBRTheme.forest)
                    .frame(width: 280, height: 158)
                    .overlay {
                        Image(systemName: "play.circle.fill")
                            .font(.system(size: 54))
                            .foregroundStyle(MBRTheme.gold)
                    }
                VStack(alignment: .leading, spacing: 8) {
                    Text("PREVIEW")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(MBRTheme.gold)
                    Text(DemoWorkout.video.title)
                        .font(.title2.weight(.semibold))
                        .foregroundStyle(MBRTheme.forest)
                    Text("See chapters, the countdown bar, and simulated Watch stats on this Apple TV.")
                        .font(.headline)
                        .foregroundStyle(MBRTheme.muted)
                }
                Spacer()
            }
            .padding(24)
            .background(Color.white)
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        }
        .buttonStyle(.card)
    }

    private func videoCard(_ video: WorkoutVideo) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ZStack(alignment: .topLeading) {
                MBRTheme.rose
                    .aspectRatio(16 / 9, contentMode: .fit)
                Image(systemName: video.isLocked ? "lock.fill" : "play.circle.fill")
                    .font(.system(size: 48))
                    .foregroundStyle(video.isLocked ? MBRTheme.forest : MBRTheme.gold)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                Text((video.category ?? "Workout").uppercased())
                    .font(.caption.weight(.bold))
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.white.opacity(0.92))
                    .foregroundStyle(MBRTheme.forest)
                    .clipShape(Capsule())
                    .padding(14)
                if video.isLocked {
                    Text("MEMBERS")
                        .font(.caption.weight(.bold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(MBRTheme.forest)
                        .foregroundStyle(.white)
                        .clipShape(Capsule())
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                        .padding(14)
                }
            }
            VStack(alignment: .leading, spacing: 6) {
                Text(video.title)
                    .font(.headline)
                    .foregroundStyle(MBRTheme.forest)
                    .lineLimit(2)
                if let description = video.description, !description.isEmpty {
                    Text(description)
                        .font(.caption)
                        .foregroundStyle(MBRTheme.muted)
                        .lineLimit(2)
                }
                Text(video.isStream ? "Follow-along" : "iPhone / web warmup")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(MBRTheme.gold)
            }
            .padding(16)
        }
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
    }
}
