import {describe, expect, it} from "vitest";
import {createReplayContributionRegistry} from "../../src/bus/ReplayContributionRegistry.js";
import {
    PLATFORM_UI_MACRO_RECORDABLE_FAMILIES,
    PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST,
    PLATFORM_UI_REPLAY_POLICY_PACK
} from "../../src/bus/PlatformUiReplayPolicyPack.js";
import {WORKSPACE_REPLAY_POLICY_PACK} from "../../src/bus/WorkspaceReplayPolicyPack.js";
import {
    CREATE_MENU_ITEMS,
    EXTERNAL_PLUGIN_HOST_HIDE,
    EXTERNAL_PLUGIN_HOST_SHOW,
    EXTERNAL_PLUGIN_HOST_TOGGLE,
    INSTRUMENTS_TOGGLE_PLUGIN,
    PALETTES_TOGGLE_PLUGIN,
    resolvePlatformUiMessageDescriptor
} from "../../src/bus/PlatformUiMessageNames.js";

describe("PlatformUiReplayPolicyPack", () => {

    it("declares placement toggles as semantic macro intents", () => {
        expect(resolvePlatformUiMessageDescriptor(PALETTES_TOGGLE_PLUGIN)).toEqual({
            family: "platform-ui",
            room: "platform.ui.placement",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(resolvePlatformUiMessageDescriptor(INSTRUMENTS_TOGGLE_PLUGIN)).toEqual({
            family: "platform-ui",
            room: "platform.ui.placement",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(resolvePlatformUiMessageDescriptor(EXTERNAL_PLUGIN_HOST_TOGGLE)).toEqual({
            family: "platform-ui",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(resolvePlatformUiMessageDescriptor(CREATE_MENU_ITEMS)).toEqual({
            family: "platform-ui",
            room: "platform.ui.menu",
            semantic: "semantic",
            transient: false
        });
    });

    it("opens platform UI macro commands for record/replay", () => {
        expect(PLATFORM_UI_PLACEMENT_MACRO_ALLOWLIST).toEqual([
            PALETTES_TOGGLE_PLUGIN,
            INSTRUMENTS_TOGGLE_PLUGIN
        ]);
        expect(PLATFORM_UI_MACRO_RECORDABLE_FAMILIES).toEqual([
            "command",
            "request",
            "domain",
            "platform-ui"
        ]);
        expect(PLATFORM_UI_REPLAY_POLICY_PACK.getDefaultMacroRecordAllowlist()).toEqual([
            PALETTES_TOGGLE_PLUGIN,
            INSTRUMENTS_TOGGLE_PLUGIN,
            EXTERNAL_PLUGIN_HOST_SHOW,
            EXTERNAL_PLUGIN_HOST_HIDE,
            EXTERNAL_PLUGIN_HOST_TOGGLE
        ]);
        expect(PLATFORM_UI_REPLAY_POLICY_PACK.getDefaultMacroReplayAllowlist()).toEqual([
            PALETTES_TOGGLE_PLUGIN,
            INSTRUMENTS_TOGGLE_PLUGIN,
            EXTERNAL_PLUGIN_HOST_SHOW,
            EXTERNAL_PLUGIN_HOST_HIDE,
            EXTERNAL_PLUGIN_HOST_TOGGLE
        ]);
        expect(PLATFORM_UI_REPLAY_POLICY_PACK.getRecorderPolicyConfig()).toEqual({
            allow: [
                PALETTES_TOGGLE_PLUGIN,
                INSTRUMENTS_TOGGLE_PLUGIN,
                EXTERNAL_PLUGIN_HOST_SHOW,
                EXTERNAL_PLUGIN_HOST_HIDE,
                EXTERNAL_PLUGIN_HOST_TOGGLE
            ],
            recordableFamilies: [
                "command",
                "request",
                "domain",
                "platform-ui"
            ]
        });
        expect(PLATFORM_UI_REPLAY_POLICY_PACK.getReplayPolicyConfig()).toEqual({
            allow: [
                PALETTES_TOGGLE_PLUGIN,
                INSTRUMENTS_TOGGLE_PLUGIN,
                EXTERNAL_PLUGIN_HOST_SHOW,
                EXTERNAL_PLUGIN_HOST_HIDE,
                EXTERNAL_PLUGIN_HOST_TOGGLE
            ]
        });
    });

    it("keeps record allowlist fallback for packs without replay-specific allowlists", () => {
        let registry = createReplayContributionRegistry({
            policyPacks: [
                PLATFORM_UI_REPLAY_POLICY_PACK,
                WORKSPACE_REPLAY_POLICY_PACK
            ]
        });

        expect(registry.getDefaultMacroReplayAllowlist()).toEqual([
            PALETTES_TOGGLE_PLUGIN,
            INSTRUMENTS_TOGGLE_PLUGIN,
            EXTERNAL_PLUGIN_HOST_SHOW,
            EXTERNAL_PLUGIN_HOST_HIDE,
            EXTERNAL_PLUGIN_HOST_TOGGLE,
            "WORKSPACE_OPEN_CONTEXT"
        ]);
    });

});
