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

    it("restores active hover feedback on dragover after a stray dragleave reset", () => {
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
                        contextId: "ctx-a"
                    }
                };
            }
        });
        bridge.attachTarget(targetElement, {
            id: "target-a",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            }
        });

        sourceElement.dispatchEvent(createDragEvent("dragstart", {
            clientX: 10,
            clientY: 20,
            dataTransfer
        }));
        targetElement.dispatchEvent(createDragEvent("dragenter", {
            clientX: 15,
            clientY: 25,
            dataTransfer,
            target: targetElement
        }));
        targetElement.dispatchEvent(createDragEvent("dragleave", {
            clientX: 15,
            clientY: 25,
            dataTransfer,
            target: targetElement
        }));

        expect(document.body.hasAttribute("data-ym-dnd-feedback-accept")).toBe(false);
        expect(targetElement.hasAttribute("data-ym-dnd-target-accept")).toBe(false);

        targetElement.dispatchEvent(createDragEvent("dragover", {
            clientX: 18,
            clientY: 29,
            dataTransfer,
            target: targetElement
        }));

        expect(document.body.getAttribute("data-ym-dnd-feedback-accept")).toBe("true");
        expect(document.body.getAttribute("data-ym-dnd-target")).toBe("target-a");
        expect(targetElement.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(targetElement.getAttribute("data-ym-dnd-target-over")).toBe("true");
    });

    it("clears stale hover feedback from the previous target when another target becomes active", () => {
        let runtime = new DnDRuntime();
        let bridge = new DnDDomBridge(runtime);
        let sourceElement = document.createElement("div");
        let targetA = document.createElement("div");
        let targetB = document.createElement("div");
        let dataTransfer = {
            effectAllowed: "",
            dropEffect: "",
            setData: vi.fn()
        };
        document.body.append(sourceElement, targetA, targetB);

        bridge.attachSource(sourceElement, {
            id: "source-a",
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            allowedEffects: [DND_EFFECTS.MOVE],
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.TAB_CONTEXT,
                    data: {
                        contextId: "ctx-a"
                    }
                };
            }
        });
        bridge.attachTarget(targetA, {
            id: "target-a",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            }
        });
        bridge.attachTarget(targetB, {
            id: "target-b",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            }
        });

        sourceElement.dispatchEvent(createDragEvent("dragstart", {
            clientX: 10,
            clientY: 20,
            dataTransfer
        }));
        targetA.dispatchEvent(createDragEvent("dragenter", {
            clientX: 15,
            clientY: 25,
            dataTransfer,
            target: targetA
        }));

        expect(targetA.getAttribute("data-ym-dnd-target-accept")).toBe("true");

        targetB.dispatchEvent(createDragEvent("dragover", {
            clientX: 35,
            clientY: 45,
            dataTransfer,
            target: targetB
        }));

        expect(document.body.getAttribute("data-ym-dnd-target")).toBe("target-b");
        expect(targetB.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(targetB.getAttribute("data-ym-dnd-target-over")).toBe("true");
        expect(targetA.hasAttribute("data-ym-dnd-target-accept")).toBe(false);
        expect(targetA.hasAttribute("data-ym-dnd-target-over")).toBe(false);
    });

    it("renders preview before selector-based feedback so reorder highlight can follow the preview fragment", () => {
        let runtime = new DnDRuntime();
        let bridge = new DnDDomBridge(runtime);
        let sourceElement = document.createElement("div");
        let targetElement = document.createElement("div");
        let dataTransfer = {
            effectAllowed: "",
            dropEffect: "",
            setData: vi.fn()
        };
        sourceElement.textContent = "Source";
        targetElement.setAttribute("data-ym-role", "panel-slots");
        document.body.append(sourceElement, targetElement);

        bridge.attachSource(sourceElement, {
            id: "source-a",
            type: DND_CONTENT_TYPES.PLUGIN_SLOT,
            allowedEffects: [DND_EFFECTS.MOVE],
            createPayload() {
                return {
                    type: DND_CONTENT_TYPES.PLUGIN_SLOT,
                    data: {
                        slotId: "slot-a"
                    }
                };
            }
        });
        bridge.attachTarget(targetElement, {
            id: "target-a",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE,
                    meta: {
                        preview: {
                            mode: "html-fragment",
                            targetId: "target-a",
                            insert: "append-to-target",
                            className: "cmln-dnd-slot-reorder-preview",
                            html: "<div class=\"ghost-slot\">Ghost</div>"
                        },
                        feedback: {
                            bodyTarget: "target-a",
                            targets: [
                                {
                                    selector: "[data-ym-dnd-preview=\"true\"].cmln-dnd-slot-reorder-preview",
                                    state: "accept",
                                    over: true,
                                    variant: "palette-reorder-target"
                                }
                            ]
                        }
                    }
                };
            }
        });

        sourceElement.dispatchEvent(createDragEvent("dragstart", {
            clientX: 10,
            clientY: 20,
            dataTransfer
        }));
        targetElement.dispatchEvent(createDragEvent("dragenter", {
            clientX: 15,
            clientY: 25,
            dataTransfer,
            target: targetElement
        }));

        let preview = targetElement.querySelector("[data-ym-dnd-preview=\"true\"].cmln-dnd-slot-reorder-preview");
        expect(preview).not.toBe(null);
        expect(preview.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(preview.getAttribute("data-ym-dnd-target-over")).toBe("true");
        expect(preview.getAttribute("data-ym-dnd-target-variant")).toBe("palette-reorder-target");
    });

});
