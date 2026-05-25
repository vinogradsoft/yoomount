// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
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

    it("uses visible expanded slot content as the native drag image", () => {
        let program = new SlotDraggableProgram();
        let root = document.createElement("article");
        let icon = document.createElement("div");
        let content = document.createElement("div");
        let setDragImage = vi.fn();

        root.appendChild(icon);
        root.appendChild(content);
        root.getBoundingClientRect = vi.fn(() => ({
            left: 300,
            top: 40,
            right: 340,
            bottom: 80,
            width: 40,
            height: 40
        }));
        icon.getBoundingClientRect = vi.fn(() => ({
            left: 300,
            top: 40,
            right: 340,
            bottom: 80,
            width: 40,
            height: 40
        }));
        content.getBoundingClientRect = vi.fn(() => ({
            left: 60,
            top: 34,
            right: 300,
            bottom: 116,
            width: 240,
            height: 82
        }));

        program.dragImage(
            {
                getHtml() {
                    return {get: () => root};
                }
            },
            "slot-root",
            setDragImage,
            {clientX: 180, clientY: 70}
        );

        expect(setDragImage).toHaveBeenCalledWith(content, 120, 36);
    });

    it("keeps the slot root as native drag image when dragging from the icon", () => {
        let program = new SlotDraggableProgram();
        let root = document.createElement("article");
        let icon = document.createElement("div");
        let content = document.createElement("div");
        let setDragImage = vi.fn();

        root.appendChild(icon);
        root.appendChild(content);
        root.getBoundingClientRect = vi.fn(() => ({
            left: 300,
            top: 40,
            right: 340,
            bottom: 80,
            width: 40,
            height: 40
        }));
        content.getBoundingClientRect = vi.fn(() => ({
            left: 60,
            top: 34,
            right: 300,
            bottom: 116,
            width: 240,
            height: 82
        }));

        program.dragImage(
            {
                getHtml() {
                    return {get: () => root};
                }
            },
            "slot-root",
            setDragImage,
            {clientX: 320, clientY: 60}
        );

        expect(setDragImage).toHaveBeenCalledWith(root, 20, 20);
    });

});
