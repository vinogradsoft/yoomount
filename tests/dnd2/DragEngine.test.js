// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import DragEngine from "../../src/dnd2/DragEngine.js";
import DropZoneProgram from "../../src/dnd2/DropZoneProgram.js";
import SpaceOrientation from "../../src/dnd2/geometry/SpaceOrientation.js";
import $ from "../../src/utils/DOMUtils.js";

class AcceptingDropZoneProgram extends DropZoneProgram {

    constructor(acceptedNames) {
        super();
        this.acceptedNames = acceptedNames;
    }

    getAcceptable() {
        return this.acceptedNames;
    }

}

describe("DragEngine", () => {

    it("keeps kaban vertical direction math intact", () => {
        let engine = new DragEngine();
        let segment = {side: SpaceOrientation.BOTTOM};

        expect(engine.verticalDirection(2, segment, 0, 3)).toBe(2);
        expect(engine.verticalDirection(2, {side: SpaceOrientation.TOP}, 4, 4)).toBe(1);
    });

    it("keeps kaban horizontal direction math intact", () => {
        let engine = new DragEngine();

        expect(engine.horizontalDirection(1, {side: SpaceOrientation.RIGHT}, 0, 2)).toBe(1);
        expect(engine.horizontalDirection(1, {side: SpaceOrientation.LEFT}, 3, 3)).toBe(0);
    });

    it("resolves dragenter context by draggable component identity", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["Slot"]);
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.detectAndInstall(component);
        engine.currentDragged = {
            getName() {
                return "Slot";
            }
        };

        try {
            engine.dragenter.call({manager: engine}, {
                clientX: 10,
                clientY: 10
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(engine.getCurrentDraggableComponentName()).toBe("Slot");
        expect(engine.currentContext).toBe(engine.contexts.get(dropzone));
    });

    it("does not resolve dragenter context by draggable program name", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let dropzone = document.createElement("div");
        let program = new AcceptingDropZoneProgram(["slot-root"]);
        dropzone.dataset.dndDropzone = "slots";
        dropzone.dataset.ymRole = "panel-slots";
        root.appendChild(dropzone);
        let component = {
            getHtml() {
                return $(root);
            },
            getDropZoneProgram(name) {
                return name === "slots" ? program : null;
            }
        };
        let oldElementFromPoint = document.elementFromPoint;
        document.elementFromPoint = vi.fn(() => dropzone);
        engine.detectAndInstall(component);
        engine.currentDragged = {
            getName() {
                return "Slot";
            },
            getDraggableProgram() {
                return {
                    getName() {
                        return "slot-root";
                    }
                };
            }
        };

        try {
            engine.dragenter.call({manager: engine}, {
                clientX: 10,
                clientY: 10
            });
        } finally {
            document.elementFromPoint = oldElementFromPoint;
        }

        expect(engine.getCurrentDraggableComponentName()).toBe("Slot");
        expect(engine.currentContext).toBeUndefined();
    });

});
