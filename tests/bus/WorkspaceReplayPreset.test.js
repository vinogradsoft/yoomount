import {describe, expect, it} from "vitest";
import WORKSPACE_REPLAY_PRESET, {
    createWorkspaceReplayContributionRegistry
} from "../../src/bus/WorkspaceReplayPreset.js";
import {
    WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_HOST_ROOM,
    WORKSPACE_INTENT_FAMILY,
    WORKSPACE_INTENT_MESSAGE_DESCRIPTORS,
    WORKSPACE_INTENT_SEMANTIC,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../../src/planning/WorkspacePlanningIntentNames.js";

describe("WorkspaceReplayPreset", () => {

    it("packages workspace replay overlay as one preset object", () => {
        let registry = createWorkspaceReplayContributionRegistry();

        expect(WORKSPACE_REPLAY_PRESET.id).toBe("workspace");
        expect(WORKSPACE_REPLAY_PRESET.aliases.openPrefix).toBe("@open:");
        expect(WORKSPACE_REPLAY_PRESET.macroRecordAllowlists.default).toEqual(["WORKSPACE_OPEN_CONTEXT"]);
        expect(WORKSPACE_REPLAY_PRESET.macroRecordAllowlists.session).toEqual([
            WORKSPACE_OPEN_CONTEXT,
            WORKSPACE_SELECT_CONTEXT,
            WORKSPACE_SET_ACTIVE_VIEW
        ]);
        expect(WORKSPACE_REPLAY_PRESET.macroRecordAllowlists.sessionClose).toEqual([
            WORKSPACE_OPEN_CONTEXT,
            WORKSPACE_SELECT_CONTEXT,
            WORKSPACE_SET_ACTIVE_VIEW,
            WORKSPACE_CLOSE_ACTIVE_CONTEXT
        ]);
        expect(WORKSPACE_REPLAY_PRESET.macroRecordAllowlists.sessionDirectClose).toEqual([
            WORKSPACE_OPEN_CONTEXT,
            WORKSPACE_SELECT_CONTEXT,
            WORKSPACE_SET_ACTIVE_VIEW,
            WORKSPACE_CLOSE_ACTIVE_CONTEXT,
            WORKSPACE_CLOSE_CONTEXT
        ]);
        expect(WORKSPACE_REPLAY_PRESET.messageDescriptors).toBe(WORKSPACE_INTENT_MESSAGE_DESCRIPTORS);
        expect(Object.keys(WORKSPACE_REPLAY_PRESET.messageDescriptors).sort()).toEqual([
            "WORKSPACE_CLOSE_ACTIVE_CONTEXT",
            "WORKSPACE_CLOSE_CONTEXT",
            "WORKSPACE_OPEN_CONTEXT",
            "WORKSPACE_SELECT_CONTEXT",
            "WORKSPACE_SET_ACTIVE_VIEW"
        ]);
        expect(WORKSPACE_REPLAY_PRESET.messageDescriptors[WORKSPACE_OPEN_CONTEXT]).toEqual({
            family: WORKSPACE_INTENT_FAMILY,
            room: WORKSPACE_HOST_ROOM,
            semantic: WORKSPACE_INTENT_SEMANTIC,
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(WORKSPACE_REPLAY_PRESET.recorderDefaults).toEqual({
            allowFamilies: [WORKSPACE_INTENT_FAMILY],
            allowRooms: [WORKSPACE_HOST_ROOM]
        });
        expect(WORKSPACE_REPLAY_PRESET.replayDefaults).toEqual({
            allowFamilies: [WORKSPACE_INTENT_FAMILY],
            allowRooms: [WORKSPACE_HOST_ROOM]
        });
        expect(WORKSPACE_REPLAY_PRESET.policyPack).toBeDefined();
        expect(registry.getDefaultMacroRecordAllowlist()).toEqual(["WORKSPACE_OPEN_CONTEXT"]);
        expect(registry.getReplayPolicyConfig()).toMatchObject({
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"]
            }
        });
    });

});
