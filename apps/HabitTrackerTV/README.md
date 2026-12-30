# Mind & Body Reset for Apple TV (tvOS)

Self-contained SwiftUI **tvOS 18** app. It lives only in `apps/HabitTrackerTV/` so it does not touch the iPhone `HabitTracker.xcodeproj`.

The TV app talks to production: `https://mindandbodyresetcoach.com`.

- `fitness.getVideos` — workout library (Stream UIDs never leave the server)
- `fitness.getPlaybackUrl` — signed HLS for enrolled/active members and admins

## Open on a Mac

```
cd path/to/website
git pull
open apps/HabitTrackerTV/HabitTrackerTV.xcodeproj
```

No CocoaPods, Expo, or Node is required to run the TV app.

## Signing (Carter)

The project uses **Automatic** signing and an empty Development Team so it will not fight the iPhone project's manual App Store profiles.

1. Xcode → Settings → Accounts → the Apple ID on Lee Anne's paid team (`8D3TJ8W8XK` on the iOS app).
2. Select the **HabitTrackerTV** target → Signing & Capabilities.
3. Set **Team** to that paid team. Leave **Automatically manage signing** on.
4. Bundle ID (do not change unless App Store Connect requires a new one):

   `com.mindandbodyreset.habittracker.tv`

5. Confirm **Sign in with Apple** is enabled for that App ID. Xcode usually turns it on from `HabitTrackerTV.entitlements`.

If Xcode says the bundle ID is unavailable, register `com.mindandbodyreset.habittracker.tv` on the same team that owns `com.mindandbodyreset.habittracker`.

## Run

| Destination | What to pick |
|---|---|
| Simulator | Apple TV 4K (tvOS 18+) |
| Hardware | A paired Apple TV on the same Mac |

Scheme: **HabitTrackerTV**.

### Debug preview (Debug builds only)

Release builds hide the preview tools. In a Debug build:

1. Launch the app.
2. Turn on **Demo / Preview**.
3. Open **Preview follow-along**.

You should see sample HLS playback, native chapter markers, the bottom countdown bar, and simulated heart rate / effort / calories / elapsed time.

### Member playback

1. Sign in with the same email/password as the website or iPhone app (Apple Review: `apple.review@mindandbodyresetcoach.com`).
2. Enrolled (`active` or `completed`) members and admins can play Stream workouts.
3. Signed-out people and members without a program see a calm membership prompt. Locked cards stay visible.
4. Warmups that cannot play on Apple TV stay on the library with **Watch this one on your iPhone**.

Siri Remote: focus moves across the library; during playback the system AVPlayer controls and chapter markers work as usual. Menu goes back to the library.

Signed Stream tokens last about 4 hours. The player refreshes about 5 minutes before `expiresAt`.

## Watch stats relay

The TV listens on Bonjour `_mbr-workout._tcp`. During a workout with **Live stats from Apple Watch** on, the iPhone app connects and sends newline-delimited JSON:

```json
{"v":1,"heartRate":124,"effort":"steady","calories":86,"elapsedSeconds":240}
```

`effort` is `easy`, `steady`, or `strong`. If no Watch stats arrive, the TV simply hides the stats panel.

Local Network permission must be allowed on the Apple TV the first time the listener starts, and on the iPhone the first time it looks for the TV.

## App Store Connect (later)

- Platform: tvOS
- Name: Mind & Body Reset
- Bundle ID: `com.mindandbodyreset.habittracker.tv`
- Privacy: `https://mindandbodyresetcoach.com/privacy`

## What this Linux/cloud environment could not verify

Xcode, the tvOS SDK, Simulator, and Apple TV hardware are not available here. After opening the project on a Mac, check:

- Signing with the paid team
- Library load + sign-in against production
- Locked vs enrolled vs admin playback
- HLS play, chapters, countdown, token refresh
- Debug preview overlay and simulated stats
- Bonjour listener and iPhone sender (Local Network prompt)
- Siri Remote focus
