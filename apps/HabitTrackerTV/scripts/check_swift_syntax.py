#!/usr/bin/env python3
"""Static Swift checks that can run without Xcode: balance, required APIs, project wiring."""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "HabitTrackerTV"
PBX = ROOT / "HabitTrackerTV.xcodeproj" / "project.pbxproj"

REQUIRED_SNIPPETS = {
    "fitness.getVideos": APP / "Features" / "Library" / "LibraryView.swift",
    "fitness.getPlaybackUrl": APP / "Features" / "Player" / "WorkoutPlayerView.swift",
    "AVNavigationMarkersGroup": APP / "Core" / "Playback" / "PlaybackSession.swift",
    "AVPlayerViewController": APP / "Features" / "Player" / "TVPlayerController.swift",
    "_mbr-workout._tcp": APP / "Config" / "AppConfig.swift",
    "NWListener": APP / "Core" / "Stats" / "WatchStatsListener.swift",
    "Demo / Preview": APP / "Features" / "Library" / "LibraryView.swift",
    "monospacedDigit": APP / "Features" / "Player" / "WorkoutOverlayView.swift",
}


def strip_strings_and_comments(source: str) -> str:
    """Remove comments and string literals, including nested \\(interpolation)."""
    out: list[str] = []
    i = 0
    n = len(source)
    while i < n:
        if source.startswith("//", i):
            i = source.find("\n", i)
            if i < 0:
                break
            continue
        if source.startswith("/*", i):
            end = source.find("*/", i + 2)
            i = n if end < 0 else end + 2
            continue
        if source.startswith('"""', i):
            end = source.find('"""', i + 3)
            i = n if end < 0 else end + 3
            out.append('""')
            continue
        if source[i] == '"':
            i += 1
            while i < n:
                if source[i] == "\\":
                    i += 2
                    continue
                if source[i] == '"':
                    i += 1
                    break
                if source.startswith("\\(", i):
                    depth = 1
                    i += 2
                    while i < n and depth:
                        if source[i] == "(":
                            depth += 1
                        elif source[i] == ")":
                            depth -= 1
                        i += 1
                    continue
                i += 1
            out.append('""')
            continue
        out.append(source[i])
        i += 1
    return "".join(out)


def check_balance(path: Path, source: str) -> list[str]:
    cleaned = strip_strings_and_comments(source)
    pairs = {"(": ")", "[": "]", "{": "}"}
    stack: list[str] = []
    for char in cleaned:
        if char in pairs:
            stack.append(pairs[char])
        elif char in pairs.values():
            if not stack or stack[-1] != char:
                return [f"{path}: unbalanced '{char}'"]
            stack.pop()
    if stack:
        return [f"{path}: unclosed '{stack[-1]}'"]
    return []


def main() -> int:
    errors: list[str] = []
    swift_files = sorted(APP.rglob("*.swift"))
    if not swift_files:
        errors.append("No Swift files found")
    pbx = PBX.read_text() if PBX.exists() else ""
    if "SDKROOT = appletvos;" not in pbx:
        errors.append("Xcode project is not targeting appletvos")
    if "TVOS_DEPLOYMENT_TARGET = 18.0;" not in pbx:
        errors.append("Xcode project is not targeting tvOS 18")
    if "com.mindandbodyreset.habittracker.tv" not in pbx:
        errors.append("Bundle ID is missing from the Xcode project")
    if "HabitTracker.xcodeproj" in pbx:
        errors.append("TV project must stay independent of the iOS Xcode project")

    for path in swift_files:
        source = path.read_text()
        errors.extend(check_balance(path.relative_to(ROOT), source))
        rel = str(path.relative_to(ROOT))
        if rel not in pbx and path.name not in pbx:
            errors.append(f"{rel} is not referenced by project.pbxproj")

    for snippet, path in REQUIRED_SNIPPETS.items():
        if snippet not in path.read_text():
            errors.append(f"{path.relative_to(ROOT)} is missing {snippet}")

    ios_pbx = ROOT.parent / "HabitTracker" / "HabitTracker.xcodeproj" / "project.pbxproj"
    if ios_pbx.exists() and "HabitTrackerTV" in ios_pbx.read_text():
        errors.append("iOS project.pbxproj should not mention HabitTrackerTV")

    if errors:
        print("Swift/static checks failed:")
        for error in errors:
            print(" -", error)
        return 1
    print(f"Checked {len(swift_files)} Swift files and the tvOS Xcode project.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
