// @vitest-environment jsdom

import {afterEach, describe, expect, it} from "vitest";
import DnDFeedbackRenderer from "../../src/dnd/DnDFeedbackRenderer.js";
import {DND_EFFECTS, DND_SESSION_STATES} from "../../src/dnd/DnDConstants.js";

function createEntry(id, groupId = null) {
    let element = document.createElement("div");
    document.body.appendChild(element);

    return {
        id,
        element,
        spec: groupId == null ? {} : {groupId}
    };
}

afterEach(() => {
    document.body.innerHTML = "";
});

describe("DnDFeedbackRenderer", () => {

    it("projects accepted and rejected feedback onto body and grouped targets", () => {
        let renderer = new DnDFeedbackRenderer();
        let active = createEntry("target-a", "tabs");
        let grouped = createEntry("target-b", "tabs");
        let isolated = createEntry("target-c", "other");

        renderer.render({
            session: {
                state: DND_SESSION_STATES.OVER
            },
            activeEntry: {
                ...active,
                decision: {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                }
            },
            targetEntries: [active, grouped, isolated]
        });

        expect(document.body.getAttribute("data-ym-dnd-feedback-active")).toBe("true");
        expect(document.body.getAttribute("data-ym-dnd-feedback-accept")).toBe("true");
        expect(document.body.getAttribute("data-ym-dnd-effect")).toBe(DND_EFFECTS.MOVE);
        expect(document.body.getAttribute("data-ym-dnd-target")).toBe("target-a");
        expect(active.element.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(grouped.element.getAttribute("data-ym-dnd-target-accept")).toBe("true");
        expect(grouped.element.getAttribute("data-ym-dnd-target-over")).toBe("true");
        expect(isolated.element.hasAttribute("data-ym-dnd-target-accept")).toBe(false);

        renderer.render({
            session: {
                state: DND_SESSION_STATES.DRAGGING
            },
            activeEntry: {
                ...isolated,
                decision: {
                    accepted: false,
                    effect: DND_EFFECTS.NONE
                }
            },
            targetEntries: [active, grouped, isolated]
        });

        expect(document.body.getAttribute("data-ym-dnd-feedback-reject")).toBe("true");
        expect(document.body.hasAttribute("data-ym-dnd-feedback-accept")).toBe(false);
        expect(active.element.hasAttribute("data-ym-dnd-target-accept")).toBe(false);
        expect(grouped.element.hasAttribute("data-ym-dnd-target-accept")).toBe(false);
        expect(isolated.element.getAttribute("data-ym-dnd-target-reject")).toBe("true");

        renderer.clear({
            targetEntries: [active, grouped, isolated]
        });

        expect(document.body.hasAttribute("data-ym-dnd-feedback-active")).toBe(false);
        expect(isolated.element.hasAttribute("data-ym-dnd-target-reject")).toBe(false);
    });

});
