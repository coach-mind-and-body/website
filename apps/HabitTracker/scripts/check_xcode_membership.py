#!/usr/bin/env python3
"""Assert every on-disk Swift/resource file is registered in the Xcode projects.

Parses each project.pbxproj as an OpenStep graph:
  PBXNativeTarget -> buildPhases -> PBXSourcesBuildPhase.files
  -> PBXBuildFile.fileRef -> PBXFileReference, resolving PBXGroup paths.

Files that live under a PBXFileSystemSynchronizedRootGroup folder are treated
as members of every target that lists that group.

Run from the repo root:
    python3 apps/HabitTracker/scripts/check_xcode_membership.py
"""
from __future__ import annotations

import re
import sys
from collections import Counter
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]

PROJECTS = [
    {
        "name": "HabitTracker",
        "root": REPO / "apps" / "HabitTracker",
        "pbx": REPO / "apps" / "HabitTracker" / "HabitTracker.xcodeproj" / "project.pbxproj",
        "swift_targets": {
            "HabitTracker": lambda rel: rel.startswith("HabitTracker/")
            or rel in {"Shared/WidgetSnapshot.swift", "Shared/LiveWorkoutLogic.swift"},
            "HabitTrackerWidget": lambda rel: rel.startswith("HabitTrackerWidget/")
            or rel
            in {
                "Shared/WidgetSnapshot.swift",
                "HabitTracker/Config/AppConfig.swift",
                "HabitTracker/Core/AppGroup.swift",
            },
            "HabitTrackerWatch": lambda rel: rel.startswith("HabitTrackerWatch/")
            or rel == "Shared/LiveWorkoutLogic.swift",
        },
        "resource_targets": {
            "HabitTracker": {
                "HabitTracker/Assets.xcassets",
                "HabitTracker/PrivacyInfo.xcprivacy",
            },
            "HabitTrackerWidget": {"HabitTrackerWidget/PrivacyInfo.xcprivacy"},
            "HabitTrackerWatch": {
                "HabitTrackerWatch/Assets.xcassets",
                "HabitTrackerWatch/PrivacyInfo.xcprivacy",
            },
        },
        "required_refs": {
            "HabitTracker/Info.plist",
            "HabitTracker/HabitTracker.entitlements",
            "HabitTrackerWidget/Info.plist",
            "HabitTrackerWidget/HabitTrackerWidget.entitlements",
            "HabitTrackerWatch/Info.plist",
            "HabitTrackerWatch/HabitTrackerWatch.entitlements",
        },
        "build": "41",
    },
    {
        "name": "HabitTrackerTV",
        "root": REPO / "apps" / "HabitTrackerTV",
        "pbx": REPO / "apps" / "HabitTrackerTV" / "HabitTrackerTV.xcodeproj" / "project.pbxproj",
        "swift_targets": {
            "HabitTrackerTV": lambda rel: rel.startswith("HabitTrackerTV/"),
        },
        "resource_targets": {
            "HabitTrackerTV": {
                "HabitTrackerTV/Assets.xcassets",
                "HabitTrackerTV/PrivacyInfo.xcprivacy",
            },
        },
        "required_refs": {
            "HabitTrackerTV/Info.plist",
            "HabitTrackerTV/HabitTrackerTV.entitlements",
        },
        "build": "41",
    },
]

ID_TOKEN = re.compile(r"^[A-Za-z0-9_]+$")
VERSION_RE = re.compile(r"(MARKETING_VERSION|CURRENT_PROJECT_VERSION) = ([^;]+);")


class ParseError(ValueError):
    pass


class Parser:
    def __init__(self, text: str) -> None:
        self.text = text
        self.i = 0
        self.n = len(text)

    def parse(self):
        self.skip()
        value = self.parse_value()
        self.skip()
        if self.i != self.n:
            raise ParseError(f"trailing content at offset {self.i}")
        return value

    def skip(self) -> None:
        while self.i < self.n:
            ch = self.text[self.i]
            if ch in " \t\r\n":
                self.i += 1
                continue
            if self.text.startswith("//", self.i):
                nl = self.text.find("\n", self.i)
                self.i = self.n if nl < 0 else nl + 1
                continue
            if self.text.startswith("/*", self.i):
                end = self.text.find("*/", self.i + 2)
                if end < 0:
                    raise ParseError("unterminated block comment")
                self.i = end + 2
                continue
            break

    def parse_value(self):
        self.skip()
        if self.i >= self.n:
            raise ParseError("unexpected end of file")
        ch = self.text[self.i]
        if ch == "{":
            return self.parse_dict()
        if ch == "(":
            return self.parse_array()
        if ch == '"':
            return self.parse_quoted()
        return self.parse_unquoted()

    def parse_dict(self) -> dict:
        self.i += 1
        result = {}
        while True:
            self.skip()
            if self.i < self.n and self.text[self.i] == "}":
                self.i += 1
                return result
            key = self.parse_value()
            self.skip()
            if self.i >= self.n or self.text[self.i] != "=":
                raise ParseError(f"expected '=' after key {key!r} at {self.i}")
            self.i += 1
            value = self.parse_value()
            self.skip()
            if self.i < self.n and self.text[self.i] == ";":
                self.i += 1
            result[str(key)] = value

    def parse_array(self) -> list:
        self.i += 1
        result = []
        while True:
            self.skip()
            if self.i < self.n and self.text[self.i] == ")":
                self.i += 1
                return result
            result.append(self.parse_value())
            self.skip()
            if self.i < self.n and self.text[self.i] == ",":
                self.i += 1

    def parse_quoted(self) -> str:
        self.i += 1
        out = []
        while self.i < self.n:
            ch = self.text[self.i]
            self.i += 1
            if ch == "\\":
                if self.i >= self.n:
                    raise ParseError("unterminated escape")
                out.append(self.text[self.i])
                self.i += 1
                continue
            if ch == '"':
                return "".join(out)
            out.append(ch)
        raise ParseError("unterminated quoted string")

    def parse_unquoted(self) -> str:
        start = self.i
        while self.i < self.n and self.text[self.i] not in " \t\r\n;=(){},":
            self.i += 1
        if start == self.i:
            raise ParseError(f"expected value at {self.i}")
        return self.text[start:self.i]


def fail(errors: list[str], message: str) -> None:
    errors.append(message)


def strip_id(value: str) -> str:
    return str(value).split()[0]


def posix(path: Path, root: Path) -> str:
    return str(path.resolve().relative_to(root.resolve())).replace("\\", "/")


def join_under(base: Path, component: str | None) -> Path:
    if not component:
        return base
    return (base / component).resolve()


def resolve_file_ref(
    obj: dict,
    group_dir: Path,
    project_root: Path,
) -> Path | None:
    source_tree = str(obj.get("sourceTree", "<group>"))
    path = obj.get("path") or obj.get("name")
    if source_tree in {"BUILT_PRODUCTS_DIR", "SDKROOT"}:
        return None
    if source_tree == "SOURCE_ROOT":
        return join_under(project_root, path)
    if source_tree == "<absolute>":
        return Path(path).resolve() if path else None
    return join_under(group_dir, path)


def walk_group(
    objects: dict,
    group_id: str,
    group_dir: Path,
    project_root: Path,
    resolved: dict[str, str],
    synchronized: list[tuple[str, Path, dict]],
    seen: set[str],
) -> None:
    if group_id in seen:
        return
    seen.add(group_id)
    group = objects.get(group_id)
    if not isinstance(group, dict):
        return
    isa = group.get("isa")
    if isa == "PBXFileSystemSynchronizedRootGroup":
        folder = join_under(group_dir, group.get("path") or group.get("name"))
        synchronized.append((group_id, folder, group))
        return
    if isa not in {"PBXGroup", "PBXVariantGroup"}:
        if isa == "PBXFileReference":
            resolved_path = resolve_file_ref(group, group_dir, project_root)
            if resolved_path is not None:
                try:
                    resolved[group_id] = posix(resolved_path, project_root)
                except ValueError:
                    resolved[group_id] = str(resolved_path)
        return

    next_dir = group_dir
    source_tree = str(group.get("sourceTree", "<group>"))
    component = group.get("path")
    if source_tree == "SOURCE_ROOT":
        next_dir = join_under(project_root, component)
    elif source_tree == "<absolute>" and component:
        next_dir = Path(component).resolve()
    elif component:
        next_dir = join_under(group_dir, component)

    for child in group.get("children", []) or []:
        child_id = strip_id(child)
        child_obj = objects.get(child_id)
        if not isinstance(child_obj, dict):
            continue
        child_isa = child_obj.get("isa")
        if child_isa in {"PBXGroup", "PBXVariantGroup", "PBXFileSystemSynchronizedRootGroup"}:
            walk_group(
                objects,
                child_id,
                next_dir,
                project_root,
                resolved,
                synchronized,
                seen,
            )
        elif child_isa == "PBXFileReference":
            resolved_path = resolve_file_ref(child_obj, next_dir, project_root)
            if resolved_path is None:
                continue
            try:
                resolved[child_id] = posix(resolved_path, project_root)
            except ValueError:
                resolved[child_id] = str(resolved_path)


def files_under(folder: Path, project_root: Path) -> set[str]:
    found: set[str] = set()
    if not folder.exists():
        return found
    for path in folder.rglob("*"):
        if path.is_file() or (path.is_dir() and path.suffix == ".xcassets"):
            try:
                found.add(posix(path, project_root))
            except ValueError:
                continue
    return found


def disk_swift(root: Path) -> list[str]:
    return sorted(
        str(path.relative_to(root)).replace("\\", "/")
        for path in root.rglob("*.swift")
        if path.is_file()
    )


def disk_resources(root: Path) -> list[str]:
    found: list[str] = []
    for path in root.rglob("*"):
        rel = str(path.relative_to(root)).replace("\\", "/")
        if path.is_dir() and path.suffix == ".xcassets":
            found.append(rel)
        elif path.is_file() and path.suffix in {".plist", ".entitlements", ".xcprivacy"}:
            found.append(rel)
    return sorted(found)


def parse_project(pbx_path: Path, project_root: Path) -> dict:
    text = pbx_path.read_text(encoding="utf-8")
    parsed = Parser(text).parse()
    objects = parsed.get("objects", {})
    root_id = strip_id(parsed["rootObject"])
    project = objects[root_id]
    main_group = strip_id(project["mainGroup"])

    resolved: dict[str, str] = {}
    synchronized: list[tuple[str, Path, dict]] = []
    walk_group(objects, main_group, project_root, project_root, resolved, synchronized, set())

    # File refs that are not in any group still need a path for missing-file checks.
    for obj_id, obj in objects.items():
        if not isinstance(obj, dict) or obj.get("isa") != "PBXFileReference":
            continue
        if obj_id in resolved:
            continue
        resolved_path = resolve_file_ref(obj, project_root, project_root)
        if resolved_path is None:
            continue
        try:
            resolved[obj_id] = posix(resolved_path, project_root)
        except ValueError:
            resolved[obj_id] = str(obj.get("path") or obj.get("name") or obj_id)

    targets = {}
    for target_id in project.get("targets", []) or []:
        target_id = strip_id(target_id)
        target = objects[target_id]
        name = target.get("name") or target_id
        source_paths: set[str] = set()
        resource_paths: set[str] = set()
        for phase_id in target.get("buildPhases", []) or []:
            phase = objects.get(strip_id(phase_id), {})
            isa = phase.get("isa")
            dest = None
            if isa == "PBXSourcesBuildPhase":
                dest = source_paths
            elif isa == "PBXResourcesBuildPhase":
                dest = resource_paths
            if dest is None:
                continue
            for build_id in phase.get("files", []) or []:
                build = objects.get(strip_id(build_id), {})
                file_ref = strip_id(build.get("fileRef", ""))
                if file_ref in resolved:
                    dest.add(resolved[file_ref])

        sync_ids = [strip_id(item) for item in (target.get("fileSystemSynchronizedGroups") or [])]
        for sync_id, folder, _group in synchronized:
            if sync_id in sync_ids:
                members = files_under(folder, project_root)
                source_paths.update(path for path in members if path.endswith(".swift"))
                resource_paths.update(
                    path
                    for path in members
                    if path.endswith((".xcassets", ".xcprivacy", ".plist"))
                )

        targets[name] = {
            "id": target_id,
            "sources": source_paths,
            "resources": resource_paths,
        }

    object_ids = [obj_id for obj_id in objects.keys()]
    return {
        "text": text,
        "objects": objects,
        "resolved": resolved,
        "targets": targets,
        "synchronized": synchronized,
        "object_ids": object_ids,
    }


def check_project(spec: dict, errors: list[str]) -> None:
    root: Path = spec["root"]
    try:
        parsed = parse_project(spec["pbx"], root)
    except (ParseError, KeyError, TypeError) as exc:
        fail(errors, f"{spec['name']}: failed to parse {spec['pbx'].name}: {exc}")
        return

    if parsed["synchronized"]:
        print(f"{spec['name']}: uses PBXFileSystemSynchronizedRootGroup")
        for _sync_id, folder, _group in parsed["synchronized"]:
            try:
                rel = posix(folder, root)
            except ValueError:
                rel = str(folder)
            print(f"  synchronized folder: {rel}")
            if not folder.exists():
                fail(errors, f"{spec['name']}: synchronized folder missing: {rel}")

    dupes = [item for item, count in Counter(parsed["object_ids"]).items() if count > 1]
    if dupes:
        fail(errors, f"{spec['name']}: duplicate object IDs: {', '.join(sorted(dupes))}")

    versions = VERSION_RE.findall(parsed["text"])
    marketing = {value.strip() for key, value in versions if key == "MARKETING_VERSION"}
    builds = {value.strip() for key, value in versions if key == "CURRENT_PROJECT_VERSION"}
    if marketing != {"1.5.0"}:
        fail(errors, f"{spec['name']}: MARKETING_VERSION values are {sorted(marketing)}")
    expected_build = spec.get("build", "37")
    if builds != {expected_build}:
        fail(errors, f"{spec['name']}: CURRENT_PROJECT_VERSION values are {sorted(builds)}")
    if not versions:
        fail(errors, f"{spec['name']}: no version build settings found")

    ref_paths = set(parsed["resolved"].values())
    for required in spec["required_refs"]:
        if required not in ref_paths:
            fail(errors, f"{spec['name']}: missing file reference {required}")

    for ref_id, path in parsed["resolved"].items():
        obj = parsed["objects"].get(ref_id, {})
        source_tree = str(obj.get("sourceTree", ""))
        if source_tree in {"BUILT_PRODUCTS_DIR", "SDKROOT"}:
            continue
        if path.endswith((".app", ".appex", ".framework")):
            continue
        if not (root / path).exists():
            fail(errors, f"{spec['name']}: reference {path} points to a missing file")

    print(f"\n{spec['name']} Swift membership:")
    for swift in disk_swift(root):
        owners = [
            target
            for target, predicate in spec["swift_targets"].items()
            if predicate(swift)
        ]
        if not owners:
            fail(errors, f"{spec['name']}: {swift} is on disk but no target rule matched")
            continue
        for target in owners:
            sources = parsed["targets"].get(target, {}).get("sources", set())
            if swift not in sources:
                fail(errors, f"{spec['name']}: {swift} is not in {target} Sources")
            else:
                print(f"  {target}: {swift}")

    compiled = set()
    for target in parsed["targets"].values():
        compiled.update(target["sources"])
    for path in sorted(compiled):
        if path.endswith(".swift") and not (root / path).exists():
            fail(errors, f"{spec['name']}: Sources references missing Swift file {path}")

    print(f"{spec['name']} resources:")
    for resource in disk_resources(root):
        if resource.endswith(".xcassets") or resource.endswith(".xcprivacy"):
            owners = [
                target
                for target, expected in spec["resource_targets"].items()
                if resource in expected
            ]
            if not owners:
                fail(errors, f"{spec['name']}: resource {resource} has no target rule")
                continue
            for target in owners:
                resources = parsed["targets"].get(target, {}).get("resources", set())
                if resource not in resources:
                    fail(errors, f"{spec['name']}: {resource} is not in {target} Resources")
                else:
                    print(f"  {target}: {resource}")
        elif resource not in ref_paths:
            fail(errors, f"{spec['name']}: {resource} is on disk but not referenced")
        else:
            print(f"  ref: {resource}")


def check_watch_keys(errors: list[str]) -> None:
    watch_plist = (REPO / "apps/HabitTracker/HabitTrackerWatch/Info.plist").read_text()
    watch_ent = (REPO / "apps/HabitTracker/HabitTrackerWatch/HabitTrackerWatch.entitlements").read_text()
    phone_ent = (REPO / "apps/HabitTracker/HabitTracker/HabitTracker.entitlements").read_text()
    pbx = (REPO / "apps/HabitTracker/HabitTracker.xcodeproj/project.pbxproj").read_text()

    if "workout-processing" not in watch_plist:
        fail(errors, "Watch Info.plist is missing WKBackgroundModes workout-processing")
    if "WKCompanionAppBundleIdentifier" not in watch_plist:
        fail(errors, "Watch Info.plist is missing WKCompanionAppBundleIdentifier")
    if "com.apple.developer.healthkit" not in watch_ent:
        fail(errors, "Watch entitlements are missing HealthKit")
    if "com.apple.developer.healthkit" not in phone_ent:
        fail(errors, "iPhone entitlements are missing HealthKit")
    if "INFOPLIST_KEY_WKCompanionAppBundleIdentifier" not in pbx:
        fail(errors, "Watch target is missing WKCompanionAppBundleIdentifier build setting")
    if "Embed Watch Content" not in pbx:
        fail(errors, "iPhone target is missing Embed Watch Content")
    if "HabitTrackerWatch/WatchWorkoutManager.swift" not in pbx:
        fail(errors, "WatchWorkoutManager.swift is not registered")


def main() -> int:
    errors: list[str] = []
    for spec in PROJECTS:
        check_project(spec, errors)
    check_watch_keys(errors)
    if errors:
        print("\nFAILED:")
        for error in errors:
            print(f"  - {error}")
        return 1
    print("\nAll Xcode membership, reference, ID, and version checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
