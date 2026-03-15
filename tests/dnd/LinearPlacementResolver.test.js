import {describe, expect, it} from "vitest";
import LinearPlacementResolver from "../../src/dnd/LinearPlacementResolver.js";

describe("LinearPlacementResolver", () => {

    it("resolves horizontal placements with direction-aware thresholds", () => {
        let resolver = new LinearPlacementResolver({
            axis: "horizontal",
            forwardThreshold: 0.32,
            backwardThreshold: 0.32
        });
        let candidates = [
            {
                id: "ctx-b",
                rect: {left: 100, width: 100}
            },
            {
                id: "ctx-c",
                rect: {left: 200, width: 100}
            }
        ];
        let session = {id: "session-1"};

        expect(resolver.resolve(session, {
            data: {domEvent: {clientX: 120}},
            candidates,
            createBeforePlacement: (candidate) => ({target: candidate.id}),
            createEndPlacement: () => ({target: "end"})
        })).toEqual({target: "ctx-b"});

        expect(resolver.resolve(session, {
            data: {domEvent: {clientX: 160}},
            candidates,
            createBeforePlacement: (candidate) => ({target: candidate.id}),
            createEndPlacement: () => ({target: "end"})
        })).toEqual({target: "ctx-c"});
    });

    it("supports vertical placement for future list-like components", () => {
        let resolver = new LinearPlacementResolver({
            axis: "vertical",
            threshold: 0.5
        });
        let session = {id: "session-2"};

        expect(resolver.resolve(session, {
            data: {domEvent: {clientY: 120}},
            candidates: [
                {
                    id: "row-b",
                    rect: {top: 100, height: 60}
                },
                {
                    id: "row-c",
                    rect: {top: 200, height: 60}
                }
            ],
            createBeforePlacement: (candidate) => ({target: candidate.id}),
            createEndPlacement: () => ({target: "end"})
        })).toEqual({target: "row-b"});
    });

});
