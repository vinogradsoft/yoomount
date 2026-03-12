import {describe, expect, it, vi} from "vitest";
import DnDRuntime from "../../src/dnd/DnDRuntime.js";
import {DND_CONTENT_TYPES, DND_EFFECTS, DND_EVENT_TYPES, DND_SESSION_STATES} from "../../src/dnd/DnDConstants.js";

describe("DnDRuntime", () => {

    it("starts sessions, evaluates targets, drops successfully and emits canonical events", () => {
        let runtime = new DnDRuntime();
        let listener = vi.fn();
        runtime.addStateListener(listener);

        runtime.registerSource({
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
        let drop = vi.fn(({session, targetId}) => ({
            targetId,
            sourceId: session.sourceId
        }));
        runtime.registerTarget({
            id: "target-a",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            },
            drop
        });

        let session = runtime.startSession({sourceId: "source-a"});
        let decision = runtime.enterTarget("target-a", {probe: true});
        let completed = runtime.drop("target-a");

        expect(session.state).toBe(DND_SESSION_STATES.DRAGGING);
        expect(session.payload).toEqual({
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            data: {
                contextId: "ctx-a"
            },
            meta: null
        });
        expect(decision).toEqual({
            accepted: true,
            effect: DND_EFFECTS.MOVE,
            reason: null,
            meta: null
        });
        expect(completed).toEqual({
            accepted: true,
            targetId: "target-a",
            decision: {
                accepted: true,
                effect: DND_EFFECTS.MOVE,
                reason: null,
                meta: null
            },
            result: {
                targetId: "target-a",
                sourceId: "source-a"
            }
        });
        expect(drop).toHaveBeenCalledTimes(1);
        expect(runtime.getCurrentSession()).toBe(null);
        expect(runtime.getLastCompletedSession()).toMatchObject({
            state: DND_SESSION_STATES.DROPPED,
            activeTargetId: "target-a"
        });
        expect(listener.mock.calls.map((call) => call[0].type)).toEqual([
            DND_EVENT_TYPES.SESSION_STARTED,
            DND_EVENT_TYPES.TARGET_ENTERED,
            DND_EVENT_TYPES.DROP_COMPLETED
        ]);
    });

    it("normalizes rejected decisions and supports cancellation", () => {
        let runtime = new DnDRuntime();
        runtime.registerSource({
            id: "source-a",
            type: DND_CONTENT_TYPES.PLUGIN_SLOT,
            allowedEffects: [DND_EFFECTS.COPY]
        });
        runtime.registerTarget({
            id: "target-a",
            accept() {
                return {
                    accepted: true,
                    effect: DND_EFFECTS.MOVE
                };
            }
        });

        runtime.startSession({
            sourceId: "source-a",
            payload: {
                type: DND_CONTENT_TYPES.PLUGIN_SLOT,
                data: {
                    pluginName: "alpha"
                }
            }
        });

        expect(runtime.enterTarget("target-a")).toEqual({
            accepted: false,
            effect: DND_EFFECTS.NONE,
            reason: "effect-not-allowed",
            meta: null
        });

        let cancelled = runtime.cancelSession("manual");
        expect(cancelled.state).toBe(DND_SESSION_STATES.CANCELLED);
        expect(runtime.getCurrentSession()).toBe(null);
        expect(runtime.getLastCompletedSession()).toMatchObject({
            state: DND_SESSION_STATES.CANCELLED
        });
    });

    it("keeps rejected drops active and supports object listeners plus listener removal", () => {
        let runtime = new DnDRuntime();
        let fnListener = vi.fn();
        let objectListener = {
            handleDnDEvent: vi.fn()
        };
        runtime.addStateListener(fnListener);
        runtime.addStateListener(objectListener);

        runtime.registerSource({
            id: "source-a",
            type: DND_CONTENT_TYPES.TAB_CONTEXT,
            allowedEffects: [DND_EFFECTS.MOVE]
        });
        let performDrop = vi.fn();
        runtime.registerTarget({
            id: "target-a",
            canDrop() {
                return {
                    accepted: false,
                    reason: "unsupported-target"
                };
            },
            performDrop
        });

        runtime.startSession({sourceId: "source-a"});

        expect(runtime.updateSession({targetId: "target-a"})).toEqual({
            accepted: false,
            effect: DND_EFFECTS.NONE,
            reason: "unsupported-target",
            meta: null
        });

        expect(runtime.finishSession({targetId: "target-a"})).toEqual({
            accepted: false,
            targetId: "target-a",
            decision: {
                accepted: false,
                effect: DND_EFFECTS.NONE,
                reason: "unsupported-target",
                meta: null
            },
            result: null
        });
        expect(runtime.getCurrentSession()).toMatchObject({
            state: DND_SESSION_STATES.DRAGGING,
            activeTargetId: null
        });
        expect(performDrop).not.toHaveBeenCalled();

        runtime.removeStateListener(fnListener);
        runtime.cancelSession("cleanup");

        expect(fnListener.mock.calls.map((call) => call[0].type)).toEqual([
            DND_EVENT_TYPES.SESSION_STARTED,
            DND_EVENT_TYPES.TARGET_ENTERED
        ]);
        expect(objectListener.handleDnDEvent.mock.calls.map((call) => call[0].type)).toEqual([
            DND_EVENT_TYPES.SESSION_STARTED,
            DND_EVENT_TYPES.TARGET_ENTERED,
            DND_EVENT_TYPES.SESSION_CANCELLED
        ]);
    });

});
