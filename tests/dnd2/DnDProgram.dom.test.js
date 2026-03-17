// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import DnDProgram from "../../src/dnd2/DnDProgram.js";

describe("DnDProgram", () => {

    it("creates a default ghost by cloning the draggable element", () => {
        let program = new DnDProgram();
        let element = document.createElement("div");
        element.className = "source";
        element.textContent = "A";

        let ghost = program.createGhost(null, element);

        expect(ghost).toBeTruthy();
        expect(ghost.draggable).toBeInstanceOf(Element);
        expect(ghost.draggable).not.toBe(element);
        expect(ghost.draggable.className).toBe("source");
        expect(ghost.draggable.textContent).toBe("A");
    });

    it("projects a default ghost through the target component UI when available", () => {
        let program = new DnDProgram();
        let ghostElement = document.createElement("div");
        let calls = [];
        let targetComponent = {
            getUI() {
                return {
                    insertGhost(component, node, options = {}) {
                        calls.push({component, node, options});
                        return node;
                    }
                };
            }
        };

        program.insertGhost(
            null,
            null,
            -1,
            null,
            targetComponent,
            2,
            "main",
            {draggable: ghostElement},
            3,
        );

        expect(calls).toHaveLength(1);
        expect(calls[0].component).toBe(targetComponent);
        expect(calls[0].node).toBe(ghostElement);
        expect(calls[0].options).toEqual({
            excludeElements: [],
            index: 3,
            slot: "main"
        });
    });

    it("routes default drop through the target container insertChild path", () => {
        let program = new DnDProgram();
        let draggableComponent = {id: "tool-a"};
        let calls = [];
        let targetComponent = {
            insertChild(component, slot, index) {
                calls.push({component, slot, index});
                return component;
            }
        };

        let result = program.drop(
            draggableComponent,
            null,
            -1,
            null,
            targetComponent,
            1,
            "main"
        );

        expect(result).toBe(true);
        expect(calls).toEqual([{
            component: draggableComponent,
            slot: "main",
            index: 1
        }]);
    });

});
