import Foundation
import Observation

@MainActor
@Observable
final class AuthStore {
    let client = TRPCClient()
    var user: AuthUser?
    var token: String?
    var isRestoring = true
    var errorMessage: String?
    var sessionEpoch = 0

    var isSignedIn: Bool { token != nil && user != nil && (user?.id ?? 0) > 0 }

    var isAdmin: Bool {
        let role = (user?.role ?? "").lowercased()
        let email = (user?.email ?? "").lowercased().trimmingCharacters(in: .whitespaces)
        return role == "admin"
            || email == "coach@mindandbodyresetcoach.com"
            || email == "carter@inseitzmarketing.com"
    }

    func restore() async {
        isRestoring = true
        defer { isRestoring = false }
        guard let saved = KeychainStore.readToken() else {
            token = nil
            user = nil
            return
        }
        token = saved
        await client.setToken(saved)
        if let me = try? await loadMeOptional() {
            user = me
            sessionEpoch += 1
        } else {
            signOut()
        }
    }

    private func loadMeOptional() async throws -> AuthUser? {
        struct Box: Decodable {
            let id: Int?
            let name: String?
            let email: String?
            let role: String?
        }
        do {
            let box: Box = try await client.query("auth.me")
            guard let id = box.id, id > 0 else { return nil }
            return AuthUser(id: id, name: box.name, email: box.email, role: box.role)
        } catch APIError.empty {
            return nil
        }
    }

    func signIn(email: String, password: String) async {
        errorMessage = nil
        do {
            let res = try await client.login(email: email.trimmingCharacters(in: .whitespaces), password: password)
            guard let tok = res.sessionToken, let user = res.user else {
                errorMessage = "Sign-in didn't finish. Please try again."
                return
            }
            await apply(token: tok, user: user)
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func signInWithApple(identityToken: String, name: String?) async {
        errorMessage = nil
        do {
            let res = try await client.apple(identityToken: identityToken, name: name)
            guard let tok = res.sessionToken, let user = res.user else {
                errorMessage = "Apple sign-in didn't finish. Please try again."
                return
            }
            await apply(token: tok, user: user)
        } catch {
            if !error.isCancellation { errorMessage = error.localizedDescription }
        }
    }

    func signOut() {
        KeychainStore.deleteToken()
        token = nil
        user = nil
        sessionEpoch += 1
        Task { await client.setToken(nil) }
    }

    private func apply(token: String, user: AuthUser) async {
        self.token = token
        self.user = user
        KeychainStore.saveToken(token)
        await client.setToken(token)
        sessionEpoch += 1
    }
}
