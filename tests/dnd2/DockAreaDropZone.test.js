// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import DockArea from "../../src/components/DockArea.js";
import Instruments from "../../src/components/Instruments.js";
import Palettes from "../../src/components/Palettes.js";
import DockAreaDropZone from "../../src/dnd2/DockAreaDropZone.js";
import DockItemDraggableProgram from "../../src/dnd2/DockItemDraggableProgram.js";

describe("DockArea DnD", () => {

    it("uses a dock-item draggable program with movable panel policy", () => {
        let program = new DockItemDraggableProgram();
        let palettes = new Palettes();

        expect(program.getName()).toBe("dock-item");
        expect(program.dragCondition(palettes.getHtml().get(), palettes)).toBe(true);

        palettes.setDockItemMovable(false);

        expect(program.dragCondition(palettes.getHtml().get(), palettes)).toBe(false);
    });

    it("reorders dock items inside the same dock area", () => {
        let dockArea = new DockArea({position: "right"});
        let instruments = new Instruments();
        let palettes = new Palettes();
        let dropZone = new DockAreaDropZone();

        dockArea.add(instruments);
        dockArea.add(palettes);

        expect(dropZone.getAcceptable()).toEqual(["Instruments", "Palettes"]);
        expect(dropZone.dropCondition(instruments, dockArea, 0, "items", dockArea, 1, "items")).toBe(true);
        expect(dropZone.drop(instruments, dockArea, 0, "items", dockArea, 1, "items")).toBe(true);

        expect(dockArea.getItems()).toEqual([palettes, instruments]);
    });

    it("transfers dock items between dock areas", () => {
        let leftDock = new DockArea({position: "left"});
        let rightDock = new DockArea({position: "right"});
        let instruments = new Instruments();
        let palettes = new Palettes();
        let dropZone = new DockAreaDropZone();

        leftDock.add(instruments);
        rightDock.add(palettes);

        expect(dropZone.dropCondition(palettes, rightDock, 0, "items", leftDock, 1, "items")).toBe(true);
        expect(dropZone.drop(palettes, rightDock, 0, "items", leftDock, 1, "items")).toBe(true);

        expect(leftDock.getItems()).toEqual([instruments, palettes]);
        expect(rightDock.getItems()).toEqual([]);
        expect(palettes.getParent()).toBe(leftDock);
        expect(palettes.getPosition()).toBe("left");
    });

    it("transfers dock items into an empty dock area", () => {
        let leftDock = new DockArea({position: "left"});
        let rightDock = new DockArea({position: "right"});
        let palettes = new Palettes();
        let dropZone = new DockAreaDropZone();

        rightDock.add(palettes);

        expect(leftDock.getItems()).toEqual([]);
        expect(dropZone.dropCondition(palettes, rightDock, 0, "items", leftDock, 0, "items")).toBe(true);
        expect(dropZone.drop(palettes, rightDock, 0, "items", leftDock, 0, "items")).toBe(true);

        expect(leftDock.getItems()).toEqual([palettes]);
        expect(rightDock.getItems()).toEqual([]);
        expect(palettes.getParent()).toBe(leftDock);
        expect(palettes.getPosition()).toBe("left");
    });

    it("rejects non-items roles, invalid indexes, and duplicate target dock items", () => {
        let leftDock = new DockArea({position: "left"});
        let rightDock = new DockArea({position: "right"});
        let palettes = new Palettes();
        let duplicatePalettes = new Palettes();
        let dropZone = new DockAreaDropZone();

        leftDock.add(palettes);
        duplicatePalettes.setId(palettes.getId());
        rightDock.add(duplicatePalettes);

        expect(dropZone.dropCondition(palettes, leftDock, 0, "items", leftDock, 0, "left")).toBe(false);
        expect(dropZone.dropCondition(palettes, leftDock, 0, "items", leftDock, 5, "items")).toBe(false);
        expect(dropZone.dropCondition(palettes, leftDock, 0, "items", rightDock, 0, "items")).toBe(false);
    });

});
