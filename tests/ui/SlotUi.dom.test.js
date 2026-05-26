// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Palettes from "../../src/components/Palettes.js";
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

    it("applies slot height state as a template-level css variable", () => {
        let slot = new Slot();
        let root = slot.getHtml().get();

        expect(slot.setHeightPx(146.4)).toBe(true);

        expect(slot.getHeightPx()).toBe(146);
        expect(root.style.getPropertyValue("--studio-slot-height")).toBe("146px");
        expect(root.getAttribute("data-ym-state-resized")).toBe("true");
        expect(root.getAttribute("data-ym-size-height")).toBe("compact");
        expect(root.querySelector('[data-ym-role="slot-content"]').getAttribute("data-ym-size-height"))
            .toBe("compact");
        expect(slot.setHeightPx("tall")).toBe(false);
        expect(slot.getHeightPx()).toBe(146);

        expect(slot.setHeightPx(20)).toBe(true);
        expect(slot.getHeightPx()).toBe(82);
        expect(root.getAttribute("data-ym-size-height")).toBe("compact");

        expect(slot.setHeightPx(190)).toBe(true);
        expect(root.getAttribute("data-ym-size-height")).toBe("regular");

        expect(slot.setHeightPx(260)).toBe(true);
        expect(root.getAttribute("data-ym-size-height")).toBe("tall");

        expect(slot.setHeightPx(null)).toBe(true);

        expect(root.style.getPropertyValue("--studio-slot-height")).toBe("");
        expect(root.hasAttribute("data-ym-state-resized")).toBe(false);
        expect(root.hasAttribute("data-ym-size-height")).toBe(false);
        expect(root.querySelector('[data-ym-role="slot-content"]').hasAttribute("data-ym-size-height"))
            .toBe(false);
    });

    it("resizes a slot through the resize handle without starting native DnD", () => {
        let slot = new Slot();
        let root = slot.getHtml().get();
        let content = root.querySelector('[data-ym-role="slot-content"]');
        let handle = root.querySelector('[data-ym-role="slot-resize-handle"]');

        content.getBoundingClientRect = () => ({height: 120});

        let down = new MouseEvent("mousedown", {
            button: 0,
            clientY: 10,
            bubbles: true,
            cancelable: true
        });
        let move = new MouseEvent("mousemove", {
            clientY: 45,
            bubbles: true,
            cancelable: true
        });
        let up = new MouseEvent("mouseup", {
            clientY: 45,
            bubbles: true,
            cancelable: true
        });

        handle.dispatchEvent(down);
        root.ownerDocument.dispatchEvent(move);

        expect(down.defaultPrevented).toBe(true);
        expect(slot.getHeightPx()).toBe(155);
        expect(root.getAttribute("data-ym-state-resizing")).toBe("true");
        expect(handle.getAttribute("draggable")).toBe("false");
        expect(handle.hasAttribute("data-dnd-no-drag")).toBe(true);

        root.ownerDocument.dispatchEvent(up);

        expect(slot.getHeightPx()).toBe(155);
        expect(root.hasAttribute("data-ym-state-resizing")).toBe(false);
    });

    it("uses the visible slot panel as the resize start height", () => {
        let slot = new Slot();
        let root = slot.getHtml().get();
        let content = root.querySelector('[data-ym-role="slot-content"]');
        let handle = root.querySelector('[data-ym-role="slot-resize-handle"]');
        let visiblePanel = handle.parentElement;

        visiblePanel.getBoundingClientRect = () => ({height: 155});
        content.getBoundingClientRect = () => ({height: 120});

        handle.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientY: 10,
            bubbles: true,
            cancelable: true
        }));
        root.ownerDocument.dispatchEvent(new MouseEvent("mousemove", {
            clientY: 10,
            bubbles: true,
            cancelable: true
        }));

        expect(slot.getHeightPx()).toBe(155);
    });

    it("commits final slot resize through the parent request api", () => {
        let palettes = new Palettes();
        let slot = new Slot();
        slot.setId("slot-a");
        palettes.add(slot);
        let requestResize = vi.spyOn(palettes, "requestSetSlotHeightPx").mockReturnValue(true);

        let root = slot.getHtml().get();
        let content = root.querySelector('[data-ym-role="slot-content"]');
        let handle = root.querySelector('[data-ym-role="slot-resize-handle"]');

        content.getBoundingClientRect = () => ({height: 120});

        handle.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientY: 10,
            bubbles: true,
            cancelable: true
        }));
        root.ownerDocument.dispatchEvent(new MouseEvent("mousemove", {
            clientY: 45,
            bubbles: true,
            cancelable: true
        }));
        root.ownerDocument.dispatchEvent(new MouseEvent("mouseup", {
            clientY: 45,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResize).toHaveBeenCalledTimes(1);
        expect(requestResize).toHaveBeenCalledWith("slot-a", 155);
    });

    it("does not resize a slot below the visual minimum", () => {
        let slot = new Slot();
        let root = slot.getHtml().get();
        let content = root.querySelector('[data-ym-role="slot-content"]');
        let handle = root.querySelector('[data-ym-role="slot-resize-handle"]');

        content.getBoundingClientRect = () => ({height: 120});

        handle.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientY: 100,
            bubbles: true,
            cancelable: true
        }));
        root.ownerDocument.dispatchEvent(new MouseEvent("mousemove", {
            clientY: 0,
            bubbles: true,
            cancelable: true
        }));

        expect(slot.getHeightPx()).toBe(82);
    });

});
