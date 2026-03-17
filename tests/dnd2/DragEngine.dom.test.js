// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import DragEngine from "../../src/dnd2/DragEngine.js";

describe("DragEngine DOM cleanup", () => {

    it("keeps the source hidden until dragend and cleans up after a successful drop", () => {
        let engine = new DragEngine();
        let root = document.createElement("div");
        let list = document.createElement("div");
        let source = document.createElement("div");
        let ghost = document.createElement("div");
        let preventDefault = vi.fn();
        let removeActiveSelectors = vi.fn();
        let drop = vi.fn(() => true);

        root.appendChild(list);
        list.appendChild(source);
        list.appendChild(ghost);
        document.body.appendChild(root);

        source.classList.add("dragging");
        source.style.display = "none";

        let descriptor = {
            element: source,
            component: {id: "slot-a"},
            origin: {
                component: {id: "palettes"},
                slot: null,
                index: 0
            },
            selectors: {
                active: "dragging"
            },
            program: {},
            hiddenSource: true,
            hiddenDisplay: "",
            type: "platform/palettes-slot"
        };

        let context = {
            component: {id: "palettes"},
            element: list,
            getSlot() {
                return null;
            },
            resolveDropCondition() {
                return () => true;
            },
            resolveDrop() {
                return drop;
            },
            removeActiveSelectors
        };

        engine.attachRoot(root);
        engine.currentDragged = descriptor;
        engine.currentContext = context;
        engine.demoFragment = {draggable: ghost};
        engine.demoFragmentIndex = 0;
        engine.findContext = () => context;
        document.elementFromPoint = () => list;

        engine.handleRootDrop({
            clientX: 0,
            clientY: 0,
            preventDefault
        });

        expect(preventDefault).toHaveBeenCalled();
        expect(drop).toHaveBeenCalled();
        expect(ghost.parentElement).toBe(null);
        expect(removeActiveSelectors).toHaveBeenCalled();
        expect(source.style.display).toBe("none");
        expect(engine.currentDragged).toBe(descriptor);
        expect(engine.demoFragment).toEqual({draggable: ghost});
        expect(descriptor.aborted).toBe(false);

        engine.handleDragEnd(descriptor);

        expect(source.style.display).toBe("");
        expect(source.classList.contains("dragging")).toBe(false);
        expect(engine.currentDragged).toBe(null);
        expect(engine.demoFragment).toBe(null);
    });

});
