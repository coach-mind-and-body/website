#!/usr/bin/env python3
"""Generate HabitTrackerTV.xcodeproj. Run from apps/HabitTrackerTV."""
from __future__ import annotations

import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = "HabitTrackerTV"

SWIFT = [
    "HabitTrackerTV/HabitTrackerTVApp.swift",
    "HabitTrackerTV/Config/AppConfig.swift",
    "HabitTrackerTV/Core/Theme.swift",
    "HabitTrackerTV/Core/Models.swift",
    "HabitTrackerTV/Core/KeychainStore.swift",
    "HabitTrackerTV/Core/API/APIError.swift",
    "HabitTrackerTV/Core/API/SuperJSON.swift",
    "HabitTrackerTV/Core/API/TRPCClient.swift",
    "HabitTrackerTV/Core/Auth/AuthStore.swift",
    "HabitTrackerTV/Core/Playback/PlaybackSession.swift",
    "HabitTrackerTV/Core/Stats/WatchStats.swift",
    "HabitTrackerTV/Core/Stats/WatchStatsListener.swift",
    "HabitTrackerTV/Core/Stats/DemoStatsSimulator.swift",
    "HabitTrackerTV/Features/Root/RootView.swift",
    "HabitTrackerTV/Features/Auth/LoginView.swift",
    "HabitTrackerTV/Features/Library/LibraryView.swift",
    "HabitTrackerTV/Features/Player/TVPlayerController.swift",
    "HabitTrackerTV/Features/Player/WorkoutOverlayView.swift",
    "HabitTrackerTV/Features/Player/WorkoutPlayerView.swift",
    "HabitTrackerTV/Features/Membership/MembershipPromptView.swift",
]


def uid(name: str) -> str:
    return hashlib.sha1(name.encode()).hexdigest()[:24].upper()


def main() -> None:
    missing = [path for path in SWIFT if not (ROOT / path).exists()]
    if missing:
        raise SystemExit("Missing Swift files:\n" + "\n".join(missing))

    file_refs = []
    build_files = []
    source_entries = []
    group_children = []

    for path in SWIFT:
        ref = uid("ref:" + path)
        build = uid("build:" + path)
        name = Path(path).name
        file_refs.append(
            f'\t\t{ref} /* {path} */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = {path}; sourceTree = SOURCE_ROOT; }};'
        )
        build_files.append(
            f"\t\t{build} /* {name} in Sources */ = {{isa = PBXBuildFile; fileRef = {ref} /* {path} */; }};"
        )
        source_entries.append(f"\t\t\t\t{build} /* {name} in Sources */,")
        group_children.append(f"\t\t\t\t{ref} /* {path} */,")

    assets_ref = uid("ref:assets")
    assets_build = uid("build:assets")
    privacy_ref = uid("ref:privacy")
    privacy_build = uid("build:privacy")
    info_ref = uid("ref:info")
    entitlements_ref = uid("ref:entitlements")
    product_ref = uid("ref:product")
    sources_phase = uid("phase:sources")
    frameworks_phase = uid("phase:frameworks")
    resources_phase = uid("phase:resources")
    target_id = uid("target:app")
    project_id = uid("project")
    main_group = uid("group:main")
    products_group = uid("group:products")
    project_configs = uid("cfglist:project")
    target_configs = uid("cfglist:target")
    project_debug = uid("cfg:project:debug")
    project_release = uid("cfg:project:release")
    target_debug = uid("cfg:target:debug")
    target_release = uid("cfg:target:release")

    file_refs.extend(
        [
            f'\t\t{assets_ref} /* Assets.xcassets */ = {{isa = PBXFileReference; lastKnownFileType = folder.assetcatalog; path = HabitTrackerTV/Assets.xcassets; sourceTree = SOURCE_ROOT; }};',
            f'\t\t{privacy_ref} /* PrivacyInfo.xcprivacy */ = {{isa = PBXFileReference; lastKnownFileType = text.xml; path = HabitTrackerTV/PrivacyInfo.xcprivacy; sourceTree = SOURCE_ROOT; }};',
            f'\t\t{info_ref} /* Info.plist */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = HabitTrackerTV/Info.plist; sourceTree = SOURCE_ROOT; }};',
            f'\t\t{entitlements_ref} /* HabitTrackerTV.entitlements */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = HabitTrackerTV/HabitTrackerTV.entitlements; sourceTree = SOURCE_ROOT; }};',
            f'\t\t{product_ref} /* HabitTrackerTV.app */ = {{isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = HabitTrackerTV.app; sourceTree = BUILT_PRODUCTS_DIR; }};',
        ]
    )
    group_children.extend(
        [
            f"\t\t\t\t{assets_ref} /* Assets.xcassets */,",
            f"\t\t\t\t{privacy_ref} /* PrivacyInfo.xcprivacy */,",
            f"\t\t\t\t{info_ref} /* Info.plist */,",
            f"\t\t\t\t{entitlements_ref} /* HabitTrackerTV.entitlements */,",
        ]
    )

    target_settings = """
				ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
				ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME = AccentColor;
				CODE_SIGN_ENTITLEMENTS = HabitTrackerTV/HabitTrackerTV.entitlements;
				CODE_SIGN_STYLE = Automatic;
				CURRENT_PROJECT_VERSION = 1;
				DEVELOPMENT_TEAM = "";
				GENERATE_INFOPLIST_FILE = YES;
				INFOPLIST_FILE = HabitTrackerTV/Info.plist;
				INFOPLIST_KEY_CFBundleDisplayName = "Mind & Body Reset";
				INFOPLIST_KEY_ITSAppUsesNonExemptEncryption = NO;
				INFOPLIST_KEY_LSApplicationCategoryType = "public.app-category.healthcare-fitness";
				INFOPLIST_KEY_UILaunchScreen_Generation = YES;
				LD_RUNPATH_SEARCH_PATHS = "$(inherited) @executable_path/Frameworks";
				MARKETING_VERSION = 1.0;
				PRODUCT_BUNDLE_IDENTIFIER = com.mindandbodyreset.habittracker.tv;
				PRODUCT_NAME = "$(TARGET_NAME)";
				SDKROOT = appletvos;
				SUPPORTED_PLATFORMS = "appletvos appletvsimulator";
				SUPPORTS_MACCATALYST = NO;
				SWIFT_EMIT_LOC_STRINGS = YES;
				TARGETED_DEVICE_FAMILY = 3;
				TVOS_DEPLOYMENT_TARGET = 18.0;
"""

    project_common = """
				CLANG_ENABLE_MODULES = YES;
				CLANG_ENABLE_OBJC_ARC = YES;
				COPY_PHASE_STRIP = NO;
				ENABLE_STRICT_OBJC_MSGSEND = YES;
				GCC_NO_COMMON_BLOCKS = YES;
				SDKROOT = appletvos;
				SWIFT_VERSION = 5.0;
				TARGETED_DEVICE_FAMILY = 3;
				TVOS_DEPLOYMENT_TARGET = 18.0;
"""

    pbx = f"""// !$*UTF8*$!
{{
	archiveVersion = 1;
	classes = {{
	}};
	objectVersion = 56;
	objects = {{

/* Begin PBXBuildFile section */
{chr(10).join(build_files)}
		{assets_build} /* Assets.xcassets in Resources */ = {{isa = PBXBuildFile; fileRef = {assets_ref} /* Assets.xcassets */; }};
		{privacy_build} /* PrivacyInfo.xcprivacy in Resources */ = {{isa = PBXBuildFile; fileRef = {privacy_ref} /* PrivacyInfo.xcprivacy */; }};
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
{chr(10).join(file_refs)}
/* End PBXFileReference section */

/* Begin PBXFrameworksBuildPhase section */
		{frameworks_phase} /* Frameworks */ = {{
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXGroup section */
		{main_group} = {{
			isa = PBXGroup;
			children = (
{chr(10).join(group_children)}
				{products_group} /* Products */,
			);
			sourceTree = "<group>";
		}};
		{products_group} /* Products */ = {{
			isa = PBXGroup;
			children = (
				{product_ref} /* HabitTrackerTV.app */,
			);
			name = Products;
			sourceTree = "<group>";
		}};
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
		{target_id} /* HabitTrackerTV */ = {{
			isa = PBXNativeTarget;
			buildConfigurationList = {target_configs} /* Build configuration list for PBXNativeTarget "HabitTrackerTV" */;
			buildPhases = (
				{sources_phase} /* Sources */,
				{frameworks_phase} /* Frameworks */,
				{resources_phase} /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = HabitTrackerTV;
			productName = HabitTrackerTV;
			productReference = {product_ref} /* HabitTrackerTV.app */;
			productType = "com.apple.product-type.application";
		}};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
		{project_id} /* Project object */ = {{
			isa = PBXProject;
			attributes = {{
				BuildIndependentTargetsInParallel = 1;
				LastSwiftUpdateCheck = 1600;
				LastUpgradeCheck = 1600;
				TargetAttributes = {{
					{target_id} = {{
						CreatedOnToolsVersion = 16.0;
					}};
				}};
			}};
			buildConfigurationList = {project_configs} /* Build configuration list for PBXProject "HabitTrackerTV" */;
			compatibilityVersion = "Xcode 14.0";
			developmentRegion = en;
			hasScannedForEncodings = 0;
			knownRegions = (
				en,
				Base,
			);
			mainGroup = {main_group};
			productRefGroup = {products_group} /* Products */;
			projectDirPath = "";
			projectRoot = "";
			targets = (
				{target_id} /* HabitTrackerTV */,
			);
		}};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
		{resources_phase} /* Resources */ = {{
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
				{assets_build} /* Assets.xcassets in Resources */,
				{privacy_build} /* PrivacyInfo.xcprivacy in Resources */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXResourcesBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
		{sources_phase} /* Sources */ = {{
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
{chr(10).join(source_entries)}
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXSourcesBuildPhase section */

/* Begin XCBuildConfiguration section */
		{project_debug} /* Debug */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{project_common}
				DEBUG_INFORMATION_FORMAT = dwarf;
				ENABLE_TESTABILITY = YES;
				ONLY_ACTIVE_ARCH = YES;
				SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;
				SWIFT_OPTIMIZATION_LEVEL = "-Onone";
				TVOS_DEPLOYMENT_TARGET = 18.0;
			}};
			name = Debug;
		}};
		{project_release} /* Release */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{project_common}
				DEBUG_INFORMATION_FORMAT = "dwarf-with-dsym";
				SWIFT_COMPILATION_MODE = wholemodule;
				SWIFT_OPTIMIZATION_LEVEL = "-O";
				VALIDATE_PRODUCT = YES;
			}};
			name = Release;
		}};
		{target_debug} /* Debug */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{target_settings}
			}};
			name = Debug;
		}};
		{target_release} /* Release */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
{target_settings}
			}};
			name = Release;
		}};
/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
		{project_configs} /* Build configuration list for PBXProject "HabitTrackerTV" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{project_debug} /* Debug */,
				{project_release} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
		{target_configs} /* Build configuration list for PBXNativeTarget "HabitTrackerTV" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{target_debug} /* Debug */,
				{target_release} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
/* End XCConfigurationList section */
	}};
	rootObject = {project_id} /* Project object */;
}}
"""
    out = ROOT / "HabitTrackerTV.xcodeproj" / "project.pbxproj"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(pbx)
    print(f"Wrote {out}")


if __name__ == "__main__":
    main()
