import {describe, expect, it} from "vitest";
import {
    createPrimarySecondaryFeedback,
    createSingleTargetFeedback,
    createTargetWithOutlineFeedback
} from "../../src/dnd/DnDFeedbackPresets.js";

describe("DnDFeedbackPresets", () => {

    it("builds single-target feedback presets", () => {
        expect(createSingleTargetFeedback({
            bodyTarget: "workspace-a",
            targetId: "workspace-a",
            over: true,
            variant: "workspace-open"
        })).toEqual({
            bodyTarget: "workspace-a",
            targets: [
                {
                    id: "workspace-a",
                    state: "accept",
                    over: true,
                    variant: "workspace-open"
                }
            ]
        });
    });

    it("builds primary-secondary feedback presets", () => {
        expect(createPrimarySecondaryFeedback({
            bodyTarget: "workspace-a",
            primaryTargetId: "workspace-a",
            primaryOver: true,
            primaryVariant: "workspace-open",
            secondaryTargetId: "tab-end-a",
            secondaryOver: false,
            secondaryVariant: "tab-end-target"
        })).toEqual({
            bodyTarget: "workspace-a",
            targets: [
                {
                    id: "workspace-a",
                    state: "accept",
                    over: true,
                    variant: "workspace-open"
                },
                {
                    id: "tab-end-a",
                    state: "accept",
                    over: false,
                    variant: "tab-end-target"
                }
            ]
        });
    });

    it("builds target-plus-outline feedback presets", () => {
        expect(createTargetWithOutlineFeedback({
            bodyTarget: "tab-target:ctx-b",
            targetId: "tab-target:ctx-b",
            targetOver: true,
            targetVariant: "tab-reorder-target",
            outlineTargetId: "workspace-a"
        })).toEqual({
            bodyTarget: "tab-target:ctx-b",
            targets: [
                {
                    id: "tab-target:ctx-b",
                    state: "accept",
                    over: true,
                    variant: "tab-reorder-target"
                },
                {
                    id: "workspace-a",
                    state: "accept",
                    over: false,
                    variant: "workspace-outline"
                }
            ]
        });
    });

});
