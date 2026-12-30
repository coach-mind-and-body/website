import SwiftUI

struct MembershipPromptView: View {
    @Bindable var auth: AuthStore
    var signedInWithoutMembership: Bool
    var onSignIn: (() -> Void)? = nil

    var body: some View {
        VStack(spacing: 22) {
            Text("Members workout")
                .font(MBRTheme.serif)
                .foregroundStyle(MBRTheme.forest)
            Text(copy)
                .font(.title3)
                .foregroundStyle(MBRTheme.muted)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 860)
            if !auth.isSignedIn {
                Button("Sign in") { onSignIn?() }
                    .buttonStyle(.borderedProminent)
                    .tint(MBRTheme.forest)
            }
            Text("mindandbodyresetcoach.com")
                .font(.headline)
                .foregroundStyle(MBRTheme.gold)
        }
        .padding(56)
        .background(MBRTheme.cream)
        .clipShape(RoundedRectangle(cornerRadius: 32, style: .continuous))
    }

    private var copy: String {
        if signedInWithoutMembership {
            return "Full follow-along workouts are included with 6 Habits in 6 Weeks or an active membership. You can keep browsing, and this screen will open when your access is ready. Visit mindandbodyresetcoach.com to get started."
        }
        return "Sign in with 6 Habits in 6 Weeks or a membership to watch full follow-along workouts on Apple TV. Visit mindandbodyresetcoach.com to get started."
    }
}
