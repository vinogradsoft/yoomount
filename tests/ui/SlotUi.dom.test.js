// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Slot from "../../src/components/Slot.js";
import SlotUI from "../../src/components/ui/SlotUI.js";
import SlotDraggableProgram from "../../src/dnd2/SlotDraggableProgram.js";

describe("SlotUI", () => {

    it("renders a fallback glyph when slot icon is empty", () => {
        let slot = new Slot();
        slot.setId("slot-alpha");
        slot.setPluginId("PeenTool");
        slot.setLabel("PeenTool");

        let ui = SlotUI.createUi(slot);
        ui.createHtml(slot);
        ui.renderIcon(slot, slot.getHtml(), null);

        let icon = slot.getHtml().find('[data-ym-role="slot-icon"]');
        expect(icon.html()).toContain("cmln-slot-icon-fallback");
        expect(icon.text()).toBe("P");
    });

    it("installs an explicit draggable program for platform slot sorting", () => {
        let slot = new Slot();
        let ui = SlotUI.createUi(slot);

        ui.createHtml(slot);

        expect(slot.getDraggableProgram()).toBeInstanceOf(SlotDraggableProgram);
        expect(slot.getDraggableProgram().dragCondition(slot.getHtml().get(), slot)).toBe(true);
    });

    it("installs draggable runtime through the component UI lifecycle", () => {
        let slot = new Slot();

        expect(slot.getDraggableProgram()).toBeInstanceOf(SlotDraggableProgram);
        expect(slot.draggableFormat).toBe("slot-root");
        expect(slot.draggableElement).toBe(slot.getHtml().get());
    });

});
