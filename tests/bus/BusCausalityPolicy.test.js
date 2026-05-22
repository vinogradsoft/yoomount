// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import BusDispatcher from "../../src/bus/BusDispatcher.js";
import {
    applyBusCausalityPolicy,
    createBusCausalityPolicyState,
    createBusCausalitySignature
} from "../../src/bus/BusCausalityPolicy.js";

function createMessage({
    name = "PING",
    family = "command",
    room = "workspace.loop",
    messageId = "msg-1",
    correlationId = "corr-1",
    source = {
        pluginId: "SourceTool",
        instanceId: "sourceTool"
    },
    target = {
        pluginId: "TargetTool",
        instanceId: "targetTool"
    }
} = {}) {
    return {
        name: name,
        family: family,
        room: room,
        meta: {
            messageId: messageId,
            correlationId: correlationId,
            source: source,
            target: target
        }
    };
}

describe("BusCausalityPolicy", () => {

    it("blocks repeated semantic signatures inside one correlation", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 2
        };

        expect(applyBusCausalityPolicy(createMessage({
            messageId: "msg-1"
        }), state, policy)).toMatchObject({
            ok: true,
            count: 1,
            limit: 2
        });
        expect(applyBusCausalityPolicy(createMessage({
            messageId: "msg-2"
        }), state, policy)).toMatchObject({
            ok: true,
            count: 2,
            limit: 2
        });
        expect(applyBusCausalityPolicy(createMessage({
            messageId: "msg-3"
        }), state, policy)).toMatchObject({
            ok: false,
            reason: "causality-signature-repeat-limit",
            correlationId: "corr-1",
            count: 3,
            limit: 2
        });
    });

    it("keeps different correlations and targets independent", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 1
        };

        expect(applyBusCausalityPolicy(createMessage({
            correlationId: "corr-1",
            messageId: "msg-1"
        }), state, policy).ok).toBe(true);
        expect(applyBusCausalityPolicy(createMessage({
            correlationId: "corr-2",
            messageId: "msg-2"
        }), state, policy).ok).toBe(true);
        expect(applyBusCausalityPolicy(createMessage({
            correlationId: "corr-1",
            messageId: "msg-3",
            target: {
                pluginId: "OtherTarget",
                instanceId: "otherTarget"
            }
        }), state, policy).ok).toBe(true);
        expect(applyBusCausalityPolicy(createMessage({
            correlationId: "corr-1",
            messageId: "msg-4"
        }), state, policy)).toMatchObject({
            ok: false,
            reason: "causality-signature-repeat-limit"
        });
    });

    it("uses stable signatures that ignore message id churn", () => {
        expect(createBusCausalitySignature(createMessage({
            messageId: "msg-a"
        }))).toBe(createBusCausalitySignature(createMessage({
            messageId: "msg-b"
        })));
    });

    it("lets Bus throw before dispatch when the runtime policy trips", () => {
        let bus = new Bus({
            causalityPolicy: {
                maxRepeatedSignaturePerCorrelation: 1
            }
        });
        let first = createMessage({
            messageId: "msg-1"
        });
        let second = createMessage({
            messageId: "msg-2"
        });

        expect(bus.applyCausalityPolicy(first)).toMatchObject({
            ok: true,
            count: 1
        });
        expect(() => bus.applyCausalityPolicy(second)).toThrow(
            "Bus causality policy blocked message: causality-signature-repeat-limit"
        );
    });

    it("does not dispatch a message rejected by bus causality policy", () => {
        let router = {
            dispatch: vi.fn()
        };
        let dispatcher = new BusDispatcher({
            bus: {
                applyCausalityPolicy() {
                    throw new Error("blocked");
                },
                pushCurrentBusMessageCausality() {
                    return () => {};
                }
            }
        });
        dispatcher.setRouter(router);

        expect(() => dispatcher.handleQueueMessage({
            data: createMessage()
        })).toThrow("blocked");
        expect(router.dispatch).not.toHaveBeenCalled();
    });

});
