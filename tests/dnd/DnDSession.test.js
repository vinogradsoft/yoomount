import {describe, expect, it} from "vitest";
import DnDSession from "../../src/dnd/DnDSession.js";

describe("DnDSession", () => {

    it("clones payload, meta and active decisions in JSON snapshots and copies", () => {
        let session = new DnDSession({
            id: "session-1",
            sourceId: "source-a",
            payload: {
                type: "plugin-slot",
                data: {
                    pluginName: "alpha"
                }
            },
            allowedEffects: ["copy", "move"],
            meta: {
                sourceLabel: "Alpha"
            },
            state: "dragging",
            activeTargetId: "target-a",
            activeDecision: {
                accept: true,
                effect: "move"
            },
            startedAt: 101
        });

        let json = session.toJSON();
        let clone = session.clone();

        json.payload.data.pluginName = "beta";
        json.meta.sourceLabel = "Changed";
        json.activeDecision.effect = "copy";

        expect(session.payload).toEqual({
            type: "plugin-slot",
            data: {
                pluginName: "alpha"
            }
        });
        expect(session.meta).toEqual({
            sourceLabel: "Alpha"
        });
        expect(session.activeDecision).toEqual({
            accept: true,
            effect: "move"
        });
        expect(clone).not.toBe(session);
        expect(clone.toJSON()).toEqual(session.toJSON());
    });

});
