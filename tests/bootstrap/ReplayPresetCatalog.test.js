import {describe, expect, it} from "vitest";
import ReplayPresetCatalog from "../../src/bootstrap/ReplayPresetCatalog.js";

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

});
