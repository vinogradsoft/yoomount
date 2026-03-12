// @vitest-environment jsdom

import {afterEach, describe, expect, it, vi} from "vitest";
import DnDRuntime from "../../src/dnd/DnDRuntime.js";
import DnDDomBridge from "../../src/dnd/DnDDomBridge.js";
import {DND_CONTENT_TYPES, DND_EFFECTS} from "../../src/dnd/DnDConstants.js";

function createDragEvent(type, {clientX = 0, clientY = 0, dataTransfer = null, target = null} = {}) {
    let event = new Event(type, {bubbles: true, cancelable: true});
    Object.defineProperty(event, "clientX", {value: clientX});
    Object.defineProperty(event, "clientY", {value: clientY});
    Object.defineProperty(event, "dataTransfer", {value: dataTransfer});
    if (target != null) {
        Object.defineProperty(event, "target", {value: target});
    }
    return event;
}

afterEach(() => {
    document.body.innerHTML = "";
});

describe("DnDDomBridge", () => {

    it("binds DOM drag events to runtime sessions, feedback attrs and drop completion", () => {
        let runtime = new DnDRuntime();
        let bridge = new DnDDomBridge(runtime);
        let sourceElement = document.createElement("div");
        let targetElement = document.createElement("div");
        let dataTransfer = {
            effectAllowed: "",
            dropEffect: "",
            setData: vi.fn()
        };
        document.body.append(sourceElement, targetElement);

        bridge.attachSource(sourceElement, {
            id: "source-a",
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            allowedEffects: [DND_EFFECTS.MOVE],
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: "ctx-a",
                        label: "Alpha"
                    }
                };
            }
        });
        bridge.attachTarget(targetElement, {
            id: "target-a",
            groupId: "tabs",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            },
            drop() {
                return {
                    moved: true
                };
            }
        });

        sourceElement.dispatchEvent(createDragEvent("dragstart", {
            clientX: 10,
            clientY: 20,
            dataTransfer
        }));
        expect(runtime.getCurrentSession()).toMatchObject({
            sourceId: "source-a",
            state: "dragging"
        });
        expect(sourceElement.getAttribute("data-ym-dnd-source-state")).toBe("dragging");
        expect(dataTransfer.effectAllowed).toBe("move");
        expect(dataTransfer.setData).toHaveBeenCalledWith("text/plain", "source-a");

        targetElement.dispatchEvent(createDragEvent("dragenter", {
            clientX: 15,
            clientY: 25,
            dataTransfer,
            target: targetElement
        }));
        expect(document.body.getAttribute("data-ym-dnd-feedback-active")).toBe("true");
        expect(document.body.getAttribute("data-ym-dnd-feedback-accept")).toBe("true");
        expect(document.body.getAttribute("data-ym-dnd-target")).toBe("target-a");
        expect(targetElement.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(targetElement.getAttribute("data-ym-dnd-target-over")).toBe("true");

        targetElement.dispatchEvent(createDragEvent("drop", {
            clientX: 15,
            clientY: 25,
            dataTransfer,
            target: targetElement
        }));
        expect(runtime.getCurrentSession()).toBe(null);
        expect(runtime.getLastCompletedSession()).toMatchObject({
            state: "dropped",
            activeTargetId: "target-a"
        });
        expect(document.body.hasAttribute("data-ym-dnd-feedback-active")).toBe(false);
        expect(sourceElement.hasAttribute("data-ym-dnd-source-state")).toBe(false);
        expect(targetElement.hasAttribute("data-ym-dnd-target-accept")).toBe(false);
    });

    it("mirrors accepted feedback to grouped targets and clears overlay state on drag cancel", () => {
        let runtime = new DnDRuntime();
        let bridge = new DnDDomBridge(runtime);
        let sourceElement = document.createElement("div");
        let primaryTarget = document.createElement("div");
        let groupedTarget = document.createElement("div");
        let dataTransfer = {
            effectAllowed: "",
            dropEffect: "",
            setData: vi.fn()
        };
        document.body.append(sourceElement, primaryTarget, groupedTarget);

        bridge.attachSource(sourceElement, {
            id: "source-a",
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            allowedEffects: [DND_EFFECTS.MOVE],
            label: "Source tab",
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        label: "Source tab"
                    }
                };
            }
        });
        bridge.attachTarget(primaryTarget, {
            id: "target-a",
            groupId: "tabs",
            label: "Primary target",
            accept() {
                return true;
            }
        });
        bridge.attachTarget(groupedTarget, {
            id: "target-b",
            groupId: "tabs",
            label: "Grouped target",
            accept() {
                return true;
            }
        });

        sourceElement.dispatchEvent(createDragEvent("dragstart", {
            clientX: 30,
            clientY: 40,
            dataTransfer
        }));
        primaryTarget.dispatchEvent(createDragEvent("dragenter", {
            clientX: 44,
            clientY: 55,
            dataTransfer,
            target: primaryTarget
        }));

        let overlay = document.querySelector("[data-ym-role=\"dnd-feedback-overlay\"]");
        expect(overlay).not.toBe(null);
        expect(overlay.getAttribute("data-ym-state-open")).toBe("true");
        expect(overlay.getAttribute("data-ym-dnd-overlay-accept")).toBe("true");
        expect(overlay.getAttribute("data-ym-dnd-position")).toBe("cursor");
        expect(document.body.getAttribute("data-ym-dnd-feedback-accept")).toBe("true");
        expect(groupedTarget.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(groupedTarget.getAttribute("data-ym-dnd-target-over")).toBe("true");

        sourceElement.dispatchEvent(createDragEvent("dragend", {
            clientX: 44,
            clientY: 55,
            dataTransfer
        }));

        expect(runtime.getCurrentSession()).toBe(null);
        expect(runtime.getLastCompletedSession()).toMatchObject({
            state: "cancelled"
        });
        expect(document.body.hasAttribute("data-ym-dnd-feedback-active")).toBe(false);
        expect(primaryTarget.hasAttribute("data-ym-dnd-target-accept")).toBe(false);
        expect(groupedTarget.hasAttribute("data-ym-dnd-target-accept")).toBe(false);
        expect(overlay.hasAttribute("data-ym-state-open")).toBe(false);
        expect(overlay.hasAttribute("data-ym-dnd-overlay-accept")).toBe(false);
    });

});
