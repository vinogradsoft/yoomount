// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Tool from "../../src/components/Tool.js";
import InstrumentToolDnDBehavior from "../../src/dnd/InstrumentToolDnDBehavior.js";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../../src/dnd/DnDConstants.js";

describe("InstrumentToolDnDBehavior", () => {

    it("creates a move-only source spec for tool reorder", () => {
        let tool = new Tool();
        tool.setId("tool-a");
        tool.setActionCommand("PlugVis");
        tool.setLabel("Plug Visual");
        tool.setIcon("<svg>tool</svg>");
        tool.setDnDBehavior(new InstrumentToolDnDBehavior());

        let spec = tool.getDnDBehavior().createSourceSpec(tool);

        expect(spec.id).toBe("instrument-tool:tool-a");
        expect(spec.type).toBe(DND_CONTENT_TYPES.INSTRUMENT_TOOL);
        expect(spec.allowedEffects).toEqual([DND_EFFECTS.MOVE]);
        expect(spec.feedbackLabel()).toBe("Instrument: Plug Visual");
        expect(spec.createPayload()).toEqual({
            type: DND_CONTENT_TYPES.INSTRUMENT_TOOL,
            data: {
                toolId: "tool-a",
                command: "PlugVis",
                label: "Plug Visual",
                icon: "<svg>tool</svg>"
            }
        });
    });

});
