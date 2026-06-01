// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Frame from "../../src/components/Frame.js";
import Instruments from "../../src/components/Instruments.js";
import Palettes from "../../src/components/Palettes.js";
import FramePanelDraggableProgram from "../../src/dnd2/FramePanelDraggableProgram.js";
import FrameSideDropZone from "../../src/dnd2/FrameSideDropZone.js";
import ThemeManager from "../../src/components/ui/ThemeManager.js";

function withDefaultTheme(callback) {
    let themeManager = ThemeManager.getInstance();
    let previousTheme = themeManager.getTheme();
    try {
        themeManager.setTheme(null);
        return callback();
    } finally {
        themeManager.setTheme(previousTheme);
    }
}

describe("Frame side panel DnD", () => {

    it("allows movable frame panel drags and rejects fixed panels", () => withDefaultTheme(() => {
        let program = new FramePanelDraggableProgram();
        let palettes = new Palettes();

        expect(program.getName()).toBe("frame-panel");
        expect(program.dragCondition(palettes.getHtml().get(), palettes)).toBe(true);

        palettes.setFramePanelMovable(false);

        expect(program.dragCondition(palettes.getHtml().get(), palettes)).toBe(false);
    }));

    it("reorders side panels inside the same frame role", () => withDefaultTheme(() => {
        let frame = new Frame();
        let first = new Palettes({position: "right", sizeMode: "normal"});
        let second = new Palettes({position: "right", sizeMode: "normal"});
        let dropZone = new FrameSideDropZone();

        frame.addTo("right", first);
        frame.addTo("right", second);
        let transform = vi.spyOn(frame, "transform");

        expect(dropZone.getAcceptable()).toEqual(["Palettes", "Instruments"]);
        expect(dropZone.dropCondition(first, frame, 0, "right", frame, 1, "right")).toBe(true);
        expect(dropZone.drop(first, frame, 0, "right", frame, 1, "right")).toBe(true);

        expect(frame.getChildrenInRole("right")).toEqual([second, first]);
        expect(transform).toHaveBeenCalledWith(frame);
    }));

    it("transfers side panels between frame side roles", () => withDefaultTheme(() => {
        let frame = new Frame();
        let instruments = new Instruments({position: "left"});
        let palettes = new Palettes({position: "right", sizeMode: "normal"});
        let dropZone = new FrameSideDropZone();

        frame.addTo("left", instruments);
        frame.addTo("right", palettes);

        expect(dropZone.dropCondition(palettes, frame, 0, "right", frame, 1, "left")).toBe(true);
        expect(dropZone.drop(palettes, frame, 0, "right", frame, 1, "left")).toBe(true);

        expect(palettes.getRole()).toBe("left");
        expect(palettes.getPosition()).toBe("left");
        expect(frame.getChildrenInRole("left")).toEqual([instruments, palettes]);
        expect(frame.getChildrenInRole("right")).toEqual([]);
    }));

    it("inserts preview ghost into the requested frame side role", () => withDefaultTheme(() => {
        let frame = new Frame();
        let palettes = new Palettes({position: "right", sizeMode: "normal"});
        let dropZone = new FrameSideDropZone();
        let ghost = document.createElement("section");

        dropZone.insertGhost(
            palettes,
            frame,
            0,
            "right",
            frame,
            0,
            "left",
            {draggable: ghost},
            0
        );

        expect(frame.getUI().resolveRoleTarget(frame, "left").children[0]).toBe(ghost);
        expect(frame.getUI().resolveRoleTarget(frame, "center").contains(ghost)).toBe(false);
    }));

    it("rejects non-side roles and non-frame children", () => withDefaultTheme(() => {
        let frame = new Frame();
        let otherFrame = new Frame();
        let palettes = new Palettes({position: "right", sizeMode: "normal"});
        let dropZone = new FrameSideDropZone();

        frame.addTo("right", palettes);

        expect(dropZone.dropCondition(palettes, frame, 0, "right", frame, 0, "center")).toBe(false);
        expect(dropZone.dropCondition(palettes, otherFrame, 0, "right", frame, 0, "left")).toBe(false);
    }));

});
