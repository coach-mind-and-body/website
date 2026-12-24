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
            return "Full follow-along workouts are included with an active or completed Mind and Body Reset program. You can keep browsing, and this screen will unlock when membership is active."
        }
        return "Sign in with a program membership to watch full follow-along workouts on Apple TV. Preview mode still lets you try the TV player, chapters, and Watch stats."
    }
}
