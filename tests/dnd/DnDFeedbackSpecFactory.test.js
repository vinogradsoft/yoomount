import {describe, expect, it} from "vitest";
import {createFeedback, createFeedbackTarget} from "../../src/dnd/DnDFeedbackSpecFactory.js";

describe("DnDFeedbackSpecFactory", () => {

    it("builds normalized feedback target items", () => {
        expect(createFeedbackTarget({
            id: "target-a",
            state: "accept",
            over: true,
            variant: "tab-reorder-target"
        })).toEqual({
            id: "target-a",
            state: "accept",
            over: true,
            variant: "tab-reorder-target"
        });
    });

    it("supports selector-based feedback targets", () => {
        expect(createFeedbackTarget({
            selector: "[data-ym-role=\"tab-root\"]",
            state: "accept",
            over: false
        })).toEqual({
            selector: "[data-ym-role=\"tab-root\"]",
            state: "accept",
            over: false
        });
    });

    it("builds normalized feedback payloads", () => {
        expect(createFeedback({
            bodyTarget: "target-a",
            targets: [
                createFeedbackTarget({
                    id: "target-a",
                    state: "accept",
                    over: true
                }),
                null
            ]
        })).toEqual({
            bodyTarget: "target-a",
            targets: [
                {
                    id: "target-a",
                    state: "accept",
                    over: true
                }
            ]
        });
    });

});
