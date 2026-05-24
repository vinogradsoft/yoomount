import {describe, expect, it} from "vitest";
import ReplayPresetCatalog, {
    createReplayPresetFromConfig
} from "../../src/bootstrap/ReplayPresetCatalog.js";

describe("ReplayPresetCatalog", () => {

    it("resolves preset ids from assembly config input", () => {
        let workspacePreset = {
            id: "workspace"
        };
        let documentPreset = {
            id: "document"
        };
        let catalog = new ReplayPresetCatalog({
            presets: [workspacePreset, documentPreset]
        });

        expect(catalog.resolvePresets([
            "workspace",
            {
                id: "document"
            },
            "workspace"
        ])).toEqual([workspacePreset, documentPreset]);
    });

    it("creates project-level replay presets from inline env config", () => {
        let preset = createReplayPresetFromConfig({
            id: "vector-room",
            macroRecordAllowlists: {
                default: ["SELECTION_CHANGED"],
                session: ["SELECTION_CHANGED", "SET_WIDTH"]
            },
            recorder: {
                allowRooms: ["editor.vector"]
            },
            replay: {
                allowRooms: ["editor.vector"],
                causalityPolicy: {
                    blockGraphWarnings: ["causality-cycle"]
                },
                remap: {
                    instanceIds: {
                        "vector-recorded": "vector-live"
                    }
                }
            }
        });

        expect(preset).toMatchObject({
            id: "vector-room",
            macroRecordAllowlists: {
                default: ["SELECTION_CHANGED"],
                session: ["SELECTION_CHANGED", "SET_WIDTH"]
            },
            recorderDefaults: {
                allowRooms: ["editor.vector"]
            },
            replayDefaults: {
                allowRooms: ["editor.vector"]
            }
        });
        expect(preset.policyPack.id).toBe("vector-room");
        expect(preset.policyPack.getDefaultMacroRecordAllowlist()).toEqual(["SELECTION_CHANGED"]);
        expect(preset.policyPack.getRecorderPolicyConfig()).toMatchObject({
            allowRooms: ["editor.vector"]
        });
        expect(preset.policyPack.getReplayPolicyConfig()).toMatchObject({
            allowRooms: ["editor.vector"],
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"]
            }
        });
        expect(preset.policyPack.getReplayRemapConfig()).toMatchObject({
            instanceIds: {
                "vector-recorded": "vector-live"
            }
        });
    });

    it("resolves inline project-level presets without pre-registering them", () => {
        let catalog = new ReplayPresetCatalog();
        let presets = catalog.resolvePresets([{
            id: "vector-room",
            replay: {
                allowRooms: ["editor.vector"],
                causalityPolicy: {
                    blockGraphWarnings: ["causality-cycle"]
                }
            }
        }]);

        expect(presets).toHaveLength(1);
        expect(presets[0].id).toBe("vector-room");
        expect(presets[0].policyPack.getReplayPolicyConfig()).toMatchObject({
            allowRooms: ["editor.vector"],
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"]
            }
        });
    });

});
