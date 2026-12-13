import SwiftUI
import UIKit

// MARK: - First-open intro

/// Plays the first time someone opens the gift calendar, then again each morning a new gift opens:
/// snow, a present springs in, wiggles, the lid pops off with confetti, then the title.
/// Tap Skip at any time. Reduce Motion shows the finished frame with no movement.
struct CampaignIntroView: View {
    let title: String
    let subtitle: String
    let buttonTitle: String
    /// true: the main button was tapped (open today's gift). false: Skip.
    let onDone: (Bool) -> Void

    @State private var step = 0
    @State private var wiggle: Double = 0
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    static let night = Color(red: 14 / 255, green: 58 / 255, blue: 43 / 255)

    private static let pieces: [IntroConfetti] = (0..<30).map { i in
        let angle = Double(i) / 30 * 2 * Double.pi + Double(i % 3) * 0.17
        let distance = 140 + Double((i * 37) % 120)
        return IntroConfetti(
            id: i,
            dx: cos(angle) * distance,
            dy: sin(angle) * distance - 50,
            spin: Double((i * 53) % 360),
            color: CampaignPalette.gift(i + 1),
            wide: i % 2 == 0
        )
    }

    var body: some View {
        ZStack {
            Self.night.ignoresSafeArea()
            if !reduceMotion {
                IntroSnow().ignoresSafeArea().allowsHitTesting(false)
            }
            VStack(spacing: 22) {
                Spacer(minLength: 20)
                ZStack {
                    Circle()
                        .fill(RadialGradient(colors: [HTTheme.gold.opacity(0.6), HTTheme.gold.opacity(0)], center: .center, startRadius: 4, endRadius: 170))
                        .frame(width: 340, height: 340)
                        .scaleEffect(step >= 3 ? 1.1 : 0.2)
                        .opacity(step >= 3 ? 1 : 0)
                    ForEach(Self.pieces) { piece in
                        RoundedRectangle(cornerRadius: 2, style: .continuous)
                            .fill(piece.color)
                            .frame(width: piece.wide ? 12 : 7, height: piece.wide ? 7 : 14)
                            .rotationEffect(.degrees(step >= 3 ? piece.spin : 0))
                            .offset(x: step >= 3 ? piece.dx : 0, y: step >= 3 ? piece.dy : 0)
                            .opacity(step == 3 || step == 4 ? 1 : 0)
                    }
                    IntroPresent(lidOpen: step >= 3)
                        .frame(width: 170, height: 170)
                        .rotationEffect(.degrees(wiggle), anchor: .bottom)
                        .scaleEffect(step >= 1 ? 1 : 0.2)
                        .opacity(step >= 1 ? 1 : 0)
                }
                .frame(height: 300)
                .accessibilityHidden(true)

                VStack(spacing: 12) {
                    Text(title)
                        .font(.system(size: 40, weight: .regular, design: .serif))
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.center)
                        .lineLimit(3)
                        .minimumScaleFactor(0.7)
                        .fixedSize(horizontal: false, vertical: true)
                    Text(subtitle)
                        .font(.title3.weight(.bold))
                        .foregroundStyle(CampaignPalette.goldSoft)
                        .multilineTextAlignment(.center)
                        .lineLimit(3)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .opacity(step >= 4 ? 1 : 0)
                .offset(y: step >= 4 ? 0 : 24)

                Spacer(minLength: 20)

                Button { onDone(true) } label: {
                    Text(buttonTitle)
                        .font(.subheadline.weight(.bold))
                        .padding(.horizontal, 28)
                        .padding(.vertical, 12)
                        .frame(minHeight: 44)
                        .foregroundStyle(.white)
                        .background(CampaignPalette.pink, in: Capsule())
                }
                .buttonStyle(.plain)
                .opacity(step >= 5 ? 1 : 0)
                .allowsHitTesting(step >= 5)
                .padding(.top, 12)
                .padding(.bottom, 32)
            }
            .padding(.horizontal, 28)
        }
        .overlay(alignment: .topTrailing) {
            if step < 5 {
                Button("Skip") { onDone(false) }
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white.opacity(0.85))
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .frame(minHeight: 44)
                    .padding(.top, 8)
                    .padding(.trailing, 8)
            }
        }
        .accessibilityElement(children: .contain)
        .task { await run() }
    }

    private func pause(_ ms: Int) async -> Bool {
        try? await Task.sleep(for: .milliseconds(ms))
        return !Task.isCancelled
    }

    private func run() async {
        if reduceMotion {
            step = 5
            return
        }
        guard await pause(250) else { return }
        withAnimation(.spring(response: 0.55, dampingFraction: 0.6)) { step = 1 }
        guard await pause(850) else { return }
        for angle in [9.0, -9.0, 7.0, -5.0, 0.0] {
            withAnimation(.easeInOut(duration: 0.09)) { wiggle = angle }
            guard await pause(95) else { return }
        }
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        withAnimation(.spring(response: 0.6, dampingFraction: 0.7)) { step = 3 }
        guard await pause(450) else { return }
        withAnimation(.easeOut(duration: 0.6)) { step = 4 }
        guard await pause(1100) else { return }
        withAnimation(.easeOut(duration: 0.5)) { step = 5 }
    }
}

/// The intro's background on its own: shown on the very first launch while the
/// calendar is fetched, so the intro can start on it without the dashboard flashing.
struct CampaignIntroBackdrop: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            CampaignIntroView.night.ignoresSafeArea()
            if !reduceMotion {
                IntroSnow().ignoresSafeArea()
            }
        }
        .accessibilityHidden(true)
    }
}

private struct IntroConfetti: Identifiable {
    let id: Int
    let dx: Double
    let dy: Double
    let spin: Double
    let color: Color
    let wide: Bool
}

/// A pink present with a gold ribbon and bow. The lid lifts off when open.
private struct IntroPresent: View {
    let lidOpen: Bool

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            ZStack {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .fill(CampaignPalette.pink)
                    .overlay(Rectangle().fill(HTTheme.gold).frame(width: w * 0.14))
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .frame(width: w * 0.82, height: h * 0.58)
                    .offset(y: h * 0.18)
                ZStack {
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(CampaignPalette.deepPink)
                        .overlay(Rectangle().fill(HTTheme.gold).frame(width: w * 0.14))
                        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .frame(width: w * 0.94, height: h * 0.2)
                    IntroBow()
                        .frame(width: w * 0.5, height: h * 0.22)
                        .offset(y: -h * 0.19)
                }
                .offset(y: -h * 0.2)
                .rotationEffect(.degrees(lidOpen ? -24 : 0))
                .offset(x: lidOpen ? -w * 0.2 : 0, y: lidOpen ? -h * 0.45 : 0)
            }
            .frame(width: w, height: h)
        }
    }
}

private struct IntroBow: View {
    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width
            let h = geo.size.height
            ZStack {
                Ellipse()
                    .fill(HTTheme.gold)
                    .frame(width: w * 0.5, height: h * 0.75)
                    .rotationEffect(.degrees(-30))
                    .offset(x: -w * 0.2)
                Ellipse()
                    .fill(HTTheme.gold)
                    .frame(width: w * 0.5, height: h * 0.75)
                    .rotationEffect(.degrees(30))
                    .offset(x: w * 0.2)
                Circle()
                    .fill(CampaignPalette.goldSoft)
                    .frame(width: h * 0.45, height: h * 0.45)
            }
            .frame(width: w, height: h)
        }
    }
}

/// Soft snow drawn in one Canvas, so it stays cheap.
private struct IntroSnow: View {
    var body: some View {
        TimelineView(.animation) { context in
            Canvas { gc, size in
                let t = context.date.timeIntervalSinceReferenceDate
                let width = Double(size.width)
                let height = Double(size.height)
                guard width > 0, height > 0 else { return }
                for i in 0..<60 {
                    let seed = Double(i)
                    let speed = 28 + (seed * 13).truncatingRemainder(dividingBy: 40)
                    let baseX = (seed * 97).truncatingRemainder(dividingBy: width)
                    let y = (t * speed + seed * 53).truncatingRemainder(dividingBy: height + 20) - 10
                    let x = baseX + sin(t * 0.8 + seed) * 12
                    let r = 1.5 + (seed * 7).truncatingRemainder(dividingBy: 3)
                    gc.fill(Path(ellipseIn: CGRect(x: x, y: y, width: r * 2, height: r * 2)), with: .color(.white.opacity(0.75)))
                }
            }
        }
    }
}
