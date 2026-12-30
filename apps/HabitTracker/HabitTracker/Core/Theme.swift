import SwiftUI
import UIKit

enum Keyboard {
    static func dismiss() {
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
    }
}

/// One tap recognizer on the window. It ignores text fields and does not cancel other taps.
private struct KeyboardDismissInstaller: UIViewRepresentable {
    func makeUIView(context: Context) -> UIView {
        let view = UIView()
        view.isUserInteractionEnabled = false
        view.backgroundColor = .clear
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        DispatchQueue.main.async {
            guard let window = uiView.window else { return }
            context.coordinator.attach(to: window)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        private weak var attached: UIView?

        func attach(to view: UIView) {
            guard attached !== view else { return }
            let tap = UITapGestureRecognizer(target: self, action: #selector(dismiss))
            tap.cancelsTouchesInView = false
            tap.delegate = self
            view.addGestureRecognizer(tap)
            attached = view
        }

        @objc func dismiss() { Keyboard.dismiss() }

        func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            var view: UIView? = touch.view
            while let current = view {
                if current is UITextField || current is UITextView { return false }
                view = current.superview
            }
            return true
        }
    }
}

extension View {
    /// Drag a list or scroll view to hide the keyboard, and Done to dismiss it.
    func keyboardTyping() -> some View {
        scrollDismissesKeyboard(.interactively)
            .toolbar {
                ToolbarItemGroup(placement: .keyboard) {
                    Spacer()
                    Button("Done") { Keyboard.dismiss() }
                        .fontWeight(.semibold)
                }
            }
    }

    func installKeyboardDismissTap() -> some View {
        background(KeyboardDismissInstaller())
    }
}

extension Notification.Name {
    static let mbrFoodLogged = Notification.Name("mbr.foodLogged")
    static let mbrOpenDeepLink = Notification.Name("mbr.openDeepLink")
    static let mbrDeviceToken = Notification.Name("mbr.deviceToken")
    static let mbrNotificationAction = Notification.Name("mbr.notificationAction")
}

/// Set just before a food deep link so Today can open Log food or the written-log scanner.
enum FoodIntentStore {
    static var pending: String?
}

struct FormLink: Identifiable, Hashable {
    let id: Int
}

struct PendingRecipeLink: Equatable {
    /// Nil opens the recipes list. A slug opens that recipe the way a tap would.
    var slug: String?
}

enum DeepLink: String {
    case challenge
    case coach
    case habits
    case programs
    case food
    case scan
    case form
    case fitness
    /// A shared recipe: /habit-tracker/recipes or /habit-tracker/recipes/:slug
    case recipes
    /// Seasonal gift calendar (12 Days of Christmas): email links and the daily push.
    case gifts

    static var pending: DeepLink?
    /// Set when a recipe link names a slug. Nil slug means the recipes list only.
    static var pendingRecipe: PendingRecipeLink?
    /// Set when a gift link or push names a day. The gift calendar highlights it.
    static var pendingGiftDay: Int?
    /// Set when a push names a thread. The coach inbox consumes it.
    static var pendingConversationId: Int?
    /// Set when a worksheet push names a form. The programs screen opens it.
    static var pendingFormId: Int?
    /// Set when a Belly Reset push or link should open the Belly Reset join view on Home.
    static var pendingBellyHub = false
    /// Set when a 6 Habits in 6 Weeks link should open that offer on Home.
    static var pendingSixHabits = false

    static func conversationId(from userInfo: [AnyHashable: Any]) -> Int? {
        if let n = userInfo["conversationId"] as? Int { return n }
        if let n = userInfo["conversationId"] as? NSNumber { return n.intValue }
        if let s = userInfo["conversationId"] as? String, let n = Int(s) { return n }
        return nil
    }

    static func post(_ link: DeepLink) {
        let conversationId = pendingConversationId
        let store = {
            pending = link
        }
        let announce = {
            var info: [String: Any] = ["link": link.rawValue]
            if let conversationId { info["conversationId"] = conversationId }
            NotificationCenter.default.post(
                name: .mbrOpenDeepLink,
                object: nil,
                userInfo: info
            )
        }
        if Thread.isMainThread {
            store()
            DispatchQueue.main.async(execute: announce)
        } else {
            DispatchQueue.main.async {
                store()
                announce()
            }
        }
    }

    static func consumePending() -> DeepLink? {
        let link = pending
        pending = nil
        return link
    }

    static func fromNotification(_ userInfo: [AnyHashable: Any]) -> DeepLink? {
        if let id = conversationId(from: userInfo) {
            pendingConversationId = id
        }
        if let raw = userInfo["formId"] {
            if let n = raw as? Int { pendingFormId = n }
            else if let n = raw as? NSNumber { pendingFormId = n.intValue }
            else if let s = raw as? String, let n = Int(s) { pendingFormId = n }
        }
        if let raw = userInfo["giftDay"] {
            if let n = raw as? Int { pendingGiftDay = n }
            else if let n = raw as? NSNumber { pendingGiftDay = n.intValue }
            else if let s = raw as? String, let n = Int(s) { pendingGiftDay = n }
        }
        if let raw = userInfo["tab"] as? String, let link = DeepLink(rawValue: raw.lowercased()) {
            return link
        }
        let url = (userInfo["url"] as? String ?? "").lowercased()
        if url.contains("six-habits") {
            pendingSixHabits = true
            pendingBellyHub = false
            return .habits
        }
        if url.contains("belly-reset") {
            pendingBellyHub = true
            pendingSixHabits = false
            return .habits
        }
        if url.contains("program") { return .programs }
        if url.contains("challenge") { return .challenge }
        if url.contains("coach") { return .coach }
        if url.contains("habit") { return .habits }
        return nil
    }

    /// Custom scheme keeps token handling in the caller. https links map onto the same cases.
    static func open(_ url: URL, applyToken: (String) -> Void) {
        if (url.scheme ?? "").lowercased() == "habittracker",
           let token = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?.first(where: { $0.name == "token" })?.value,
           !token.isEmpty {
            applyToken(token)
        }
        if let link = fromURL(url) {
            post(link)
        }
    }

    static func fromURL(_ url: URL) -> DeepLink? {
        let scheme = (url.scheme ?? "").lowercased()
        if scheme == "https" || scheme == "http" {
            return fromWebURL(url)
        }
        let host = (url.host ?? "").lowercased()
        if host == "auth" { return nil }
        if let link = DeepLink(rawValue: host) { return link }
        let path = url.path.lowercased()
        if path.contains("program") { return .programs }
        if path.contains("challenge") { return .challenge }
        if path.contains("coach") { return .coach }
        return nil
    }

    /// https://mindandbodyresetcoach.com paths that the apple-app-site-association file claims.
    static func fromWebURL(_ url: URL) -> DeepLink? {
        let host = (url.host ?? "").lowercased()
        guard host == "mindandbodyresetcoach.com" || host == "www.mindandbodyresetcoach.com" else {
            return nil
        }
        let parts = url.path.split(separator: "/").map { $0.lowercased() }
        guard let root = parts.first else { return nil }
        // /12-days-of-christmas/day/3 (or /day/today from Safari's app banner)
        if parts.count >= 3, parts[1] == "day", root != "habit-tracker", root != "portal" {
            if let n = Int(parts[2]), n > 0 { pendingGiftDay = n } else { pendingGiftDay = nil }
            return .gifts
        }
        if root == "portal" {
            if parts.count >= 2, parts[1] == "forms" {
                if parts.count >= 3, let id = Int(parts[2]), id > 0 {
                    pendingFormId = id
                } else {
                    pendingFormId = nil
                }
                return .form
            }
            return .programs
        }
        guard root == "habit-tracker" else { return nil }
        let focus = URLComponents(url: url, resolvingAgainstBaseURL: false)?
            .queryItems?
            .first(where: { $0.name == "focus" })?
            .value?
            .lowercased()
        if focus == "six-habits" {
            pendingSixHabits = true
            pendingBellyHub = false
            return .habits
        }
        if focus == "belly-reset" {
            pendingBellyHub = true
            pendingSixHabits = false
            return .habits
        }
        if focus == "challenge" || parts.dropFirst().contains("challenge") {
            return .challenge
        }
        if parts.count >= 2 {
            switch parts[1] {
            case "coach":
                return .coach
            case "calories", "food":
                return .food
            case "fitness":
                return .fitness
            case "programs":
                return .programs
            case "recipes":
                let slug = parts.count >= 3 ? String(parts[2]) : ""
                pendingRecipe = PendingRecipeLink(slug: slug.isEmpty ? nil : slug)
                return .recipes
            default:
                break
            }
        }
        return .habits
    }
}

enum HTTheme {
    static let forest = Color(red: 45 / 255, green: 59 / 255, blue: 45 / 255)
    static let gold = Color(red: 201 / 255, green: 169 / 255, blue: 110 / 255)
    static let cream = Color(red: 250 / 255, green: 245 / 255, blue: 245 / 255)
    static let roseBorder = Color(red: 240 / 255, green: 232 / 255, blue: 228 / 255)
    static let muted = Color(red: 107 / 255, green: 122 / 255, blue: 107 / 255)

    static let serif = Font.system(.largeTitle, design: .serif).weight(.bold)
    static let title = Font.system(.title, design: .serif).weight(.bold)
}

/// iPhone Duo uses one expanding layout. Compact width is the outer display and regular width is the inner display.
/// The system tab bar moves itself. These helpers only pick an even column count on the inner display, so a fold
/// can split cards around the center, and a 16:9 stage that follows the width just offered.
/// Scrolling screens stay in place across the fold. The hinge angle is not a layout input.
enum DuoLayout {
    static func isRegularWidth(_ sizeClass: UserInterfaceSizeClass?) -> Bool {
        sizeClass == .regular
    }

    static func cardColumns(_ sizeClass: UserInterfaceSizeClass?) -> [GridItem] {
        if isRegularWidth(sizeClass) {
            return [
                GridItem(.flexible(), spacing: 12),
                GridItem(.flexible(), spacing: 12),
            ]
        }
        return [GridItem(.flexible(), spacing: 12)]
    }
}

extension View {
    /// The system tab bar is in the safe area, so screens no longer reserve a fixed dock gap.
    func dockScrollClearance() -> some View { self }

    func dockBottomPadding() -> some View { self }

    /// 16:9 of the width just offered, so a fold resizes the stage instead of jumping to a fixed height.
    func duoStage() -> some View {
        modifier(DuoStage())
    }

    @ViewBuilder
    func countBadge(_ count: Int) -> some View {
        if count > 0 {
            badge(count)
        } else {
            self
        }
    }
}

private struct DuoStage: ViewModifier {
    func body(content: Content) -> some View {
        Color.clear
            .aspectRatio(16.0 / 9.0, contentMode: .fit)
            .overlay { content }
            .clipped()
            .background(HTTheme.roseBorder)
    }
}

private struct OpenProfileKey: EnvironmentKey {
    static let defaultValue: () -> Void = {}
}

extension EnvironmentValues {
    var openProfile: () -> Void {
        get { self[OpenProfileKey.self] }
        set { self[OpenProfileKey.self] = newValue }
    }
}

struct ProfileAvatarButton: View {
    var auth: AuthStore
    var isActive = false
    var action: (() -> Void)? = nil
    @Environment(\.openProfile) private var openProfile

    var body: some View {
        Button {
            (action ?? openProfile)()
        } label: {
            Label("Profile", systemImage: auth.isSignedIn ? "person.crop.circle.fill" : "person.crop.circle")
                .foregroundStyle(isActive ? Color.white : HTTheme.forest)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Profile")
    }
}

struct HTCard<Content: View>: View {
    var spacing: CGFloat = 10
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: spacing) {
            content()
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.white)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .stroke(HTTheme.roseBorder, lineWidth: 1)
        )
    }
}

private struct ConfettiPiece: Identifiable {
    let id: Int
    let x: CGFloat
    let delay: Double
    let duration: Double
    let rotation: Double
    let drift: CGFloat
    let color: Color
    let w: CGFloat
    let h: CGFloat
}

/// iMessage-style confetti: pieces fall from the top of the screen.
struct ConfettiBurst: View {
    var token: Int
    @State private var pieces: [ConfettiPiece] = []

    var body: some View {
        GeometryReader { geo in
            ZStack {
                ForEach(pieces) { p in
                    FallingConfettiPiece(piece: p, canvas: geo.size)
                }
            }
        }
        .allowsHitTesting(false)
        .onChange(of: token) { old, new in
            guard new > old else { return }
            spawn()
        }
    }

    private func spawn() {
        let colors: [Color] = [
            HTTheme.gold,
            HTTheme.forest,
            Color.orange,
            Color.white,
            Color(red: 0.90, green: 0.45, blue: 0.48),
            Color(red: 0.95, green: 0.82, blue: 0.40),
            Color(red: 0.55, green: 0.72, blue: 0.55),
        ]
        pieces = (0..<72).map { i in
            ConfettiPiece(
                id: i,
                x: CGFloat.random(in: 0...1),
                delay: Double.random(in: 0...0.5),
                duration: Double.random(in: 1.9...3.1),
                rotation: Double.random(in: 180...780),
                drift: CGFloat.random(in: -50...50),
                color: colors.randomElement() ?? HTTheme.gold,
                w: CGFloat.random(in: 6...11),
                h: CGFloat.random(in: 8...18)
            )
        }
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(3.4))
            pieces = []
        }
    }
}

private struct FallingConfettiPiece: View {
    let piece: ConfettiPiece
    let canvas: CGSize
    @State private var y: CGFloat = -24
    @State private var xOff: CGFloat = 0
    @State private var rot: Double = 0
    @State private var opacity: Double = 1

    var body: some View {
        RoundedRectangle(cornerRadius: 1.5)
            .fill(piece.color)
            .frame(width: piece.w, height: piece.h)
            .rotationEffect(.degrees(rot))
            .position(x: piece.x * canvas.width + xOff, y: y)
            .opacity(opacity)
            .onAppear {
                y = -24
                opacity = 1
                withAnimation(.easeIn(duration: piece.duration).delay(piece.delay)) {
                    y = canvas.height + 36
                    xOff = piece.drift
                    rot = piece.rotation
                    opacity = 0.12
                }
            }
    }
}
