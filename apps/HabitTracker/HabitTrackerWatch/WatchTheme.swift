import SwiftUI

enum WatchTheme {
    static let forest = Color(red: 45 / 255, green: 59 / 255, blue: 45 / 255)
    static let gold = Color(red: 201 / 255, green: 169 / 255, blue: 110 / 255)
    static let cream = Color(red: 250 / 255, green: 245 / 255, blue: 245 / 255)
    static let roseBorder = Color(red: 240 / 255, green: 232 / 255, blue: 228 / 255)
    static let muted = Color(red: 107 / 255, green: 122 / 255, blue: 107 / 255)
    static let easy = Color(red: 140 / 255, green: 184 / 255, blue: 140 / 255)
    static let steady = Color(red: 201 / 255, green: 169 / 255, blue: 110 / 255)
    static let strong = Color(red: 230 / 255, green: 115 / 255, blue: 122 / 255)

    /// Cream at reduced opacity. Reads as a soft secondary label on forest and stays above WCAG AA.
    static let creamSoft = cream.opacity(0.72)
    /// Gold wash for Pause / Resume on the forest canvas.
    static let goldTint = gold.opacity(0.32)
    /// Strong / rose wash for End on the forest canvas.
    static let strongTint = strong.opacity(0.38)

    static func effortColor(_ zone: EffortZone?) -> Color {
        switch zone {
        case .easy: return easy
        case .steady: return steady
        case .strong: return strong
        case nil: return creamSoft
        }
    }
}
