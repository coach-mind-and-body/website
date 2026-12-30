import AuthenticationServices
import SwiftUI

struct LoginView: View {
    @Bindable var auth: AuthStore
    @Environment(\.dismiss) private var dismiss
    @State private var email = ""
    @State private var password = ""
    @State private var busy = false

    var body: some View {
        ZStack {
            MBRTheme.cream.ignoresSafeArea()
            VStack(spacing: 28) {
                Text("Sign in")
                    .font(MBRTheme.serif)
                    .foregroundStyle(MBRTheme.forest)
                Text("Use the same email and password as the Mind and Body Reset website or iPhone app.")
                    .font(.title3)
                    .foregroundStyle(MBRTheme.muted)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: 900)

                SignInWithAppleButton(.signIn) { request in
                    request.requestedScopes = [.fullName, .email]
                } onCompletion: { result in
                    switch result {
                    case .success(let authorization):
                        guard
                            let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
                            let tokenData = credential.identityToken,
                            let token = String(data: tokenData, encoding: .utf8)
                        else {
                            auth.errorMessage = "Apple sign-in didn't finish. Please try again."
                            return
                        }
                        let full = [credential.fullName?.givenName, credential.fullName?.familyName]
                            .compactMap { $0 }
                            .joined(separator: " ")
                        busy = true
                        Task {
                            await auth.signInWithApple(identityToken: token, name: full.isEmpty ? nil : full)
                            busy = false
                            if auth.isSignedIn { dismiss() }
                        }
                    case .failure(let error):
                        if !error.isCancellation { auth.errorMessage = error.localizedDescription }
                    }
                }
                .signInWithAppleButtonStyle(.black)
                .frame(width: 520, height: 66)

                VStack(spacing: 16) {
                    TextField("Email", text: $email)
                        .textContentType(.username)
                        .frame(width: 640)
                    SecureField("Password", text: $password)
                        .textContentType(.password)
                        .frame(width: 640)
                }

                if let err = auth.errorMessage {
                    Text(err)
                        .font(.headline)
                        .foregroundStyle(MBRTheme.strong)
                }

                HStack(spacing: 24) {
                    Button(busy ? "Signing in…" : "Sign in") {
                        busy = true
                        Task {
                            await auth.signIn(email: email, password: password)
                            busy = false
                            if auth.isSignedIn { dismiss() }
                        }
                    }
                    .disabled(busy || email.isEmpty || password.isEmpty)
                    .buttonStyle(.borderedProminent)
                    .tint(MBRTheme.forest)

                    Button("Cancel") { dismiss() }
                }
            }
            .padding(60)
        }
    }
}
