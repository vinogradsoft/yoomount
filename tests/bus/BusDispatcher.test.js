import {describe, expect, it, vi} from "vitest";
import BusDispatcher from "../../src/bus/BusDispatcher.js";

function createMessage() {
    return {
        name: "PING",
        family: "command",
        meta: {
            messageId: "msg-1",
            correlationId: "corr-1",
            source: {
                pluginId: "Source",
                instanceId: "source"
            },
            target: {
                pluginId: "Target",
                instanceId: "target"
            }
        }
    };
}

describe("BusDispatcher", () => {

    it("records router dispatch errors and still releases current causality", () => {
        let released = false;
        let entries = [];
        let error = new Error("handler failed");
        let bus = {
            applyCausalityPolicy: vi.fn(),
            pushCurrentBusMessageCausality: vi.fn(() => {
                return () => {
                    released = true;
                };
            }),
            recordDispatchError(error, message) {
                entries.push({
                    error: error,
                    message: message
                });
            }
        };
        let router = {
            dispatch: vi.fn(() => {
                throw error;
            })
        };
        let dispatcher = new BusDispatcher({bus: bus});
        let message = createMessage();
        dispatcher.setRouter(router);

        expect(() => dispatcher.handleQueueMessage({
            data: message
        })).toThrow("handler failed");

        expect(released).toBe(true);
        expect(router.dispatch).toHaveBeenCalledWith(message);
        expect(entries).toEqual([{
            error: error,
            message: message
        }]);
    });

    it("records causality policy errors before dispatching", () => {
        let entries = [];
        let decision = {
            ok: false,
            reason: "causality-signature-repeat-limit"
        };
        let error = new Error("blocked");
        error.causalityPolicyDecision = decision;
        let bus = {
            applyCausalityPolicy: vi.fn(() => {
                throw error;
            }),
            recordDispatchError(error, message) {
                entries.push({
                    error: error,
                    message: message
                });
            }
        };
        let router = {
            dispatch: vi.fn()
        };
        let dispatcher = new BusDispatcher({bus: bus});
        let message = createMessage();
        dispatcher.setRouter(router);

        expect(() => dispatcher.handleQueueMessage({
            data: message
        })).toThrow("blocked");

        expect(router.dispatch).not.toHaveBeenCalled();
        expect(entries).toEqual([{
            error: error,
            message: message
        }]);
        expect(entries[0].error.causalityPolicyDecision).toBe(decision);
    });

});
