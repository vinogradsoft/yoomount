import {describe, expect, it} from "vitest";
import {
    createVisualRuntimeProfileDescriptor,
    evaluateVisualRuntimeProfile,
    VISUAL_RUNTIME_PROFILES
} from "../../src/bus/VisualRuntimeProfile.js";

describe("VisualRuntimeProfile", () => {

    it("prefers required host profile when definition does not constrain profiles", () => {
        expect(createVisualRuntimeProfileDescriptor(null, {
            requiredProfile: VISUAL_RUNTIME_PROFILES.PANEL_DOCKED
        })).toEqual({
            profile: "panel-docked",
            defaultProfile: "dom-bound",
            supportedProfiles: []
        });
    });

    it("falls back to declared default profile when required host profile is unsupported", () => {
        expect(createVisualRuntimeProfileDescriptor({
            runtime: {
                supportedProfiles: ["tab-active"],
                defaultProfile: "tab-active"
            }
        }, {
            requiredProfile: VISUAL_RUNTIME_PROFILES.PANEL_DOCKED
        })).toEqual({
            profile: "tab-active",
            defaultProfile: "tab-active",
            supportedProfiles: ["tab-active"]
        });
    });

    it("evaluates panel-docked profile independently from visibility while inserted", () => {
        expect(evaluateVisualRuntimeProfile("panel-docked", {
            visible: false,
            inserted: true
        })).toEqual({
            accept: true,
            subscribe: true
        });
    });

});
