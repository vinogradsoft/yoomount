// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import BusDispatcher from "../../src/bus/BusDispatcher.js";
import {
    applyBusCausalityPolicy,
    createBusCausalityPolicyMessageDiagnostics,
    createBusCausalityPolicyState,
    createBusCausalityPolicyStateDiagnostics,
    createBusCausalitySignature,
    createBusCausalitySignatureDescriptor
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
            signatureDescriptor: {
                name: "PING",
                family: "command",
                room: "workspace.loop",
                source: {
                    pluginId: "SourceTool",
                    instanceId: "sourceTool"
                },
                target: {
                    pluginId: "TargetTool",
                    instanceId: "targetTool"
                }
            },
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
        expect(createBusCausalitySignatureDescriptor(createMessage({
            messageId: "msg-a"
        }))).toEqual({
            name: "PING",
            family: "command",
            room: "workspace.loop",
            source: {
                pluginId: "SourceTool",
                instanceId: "sourceTool"
            },
            target: {
                pluginId: "TargetTool",
                instanceId: "targetTool"
            }
        });
    });

    it("describes live causality guard state", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 2
        };

        applyBusCausalityPolicy(createMessage({
            messageId: "msg-1"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            messageId: "msg-2"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            messageId: "msg-3",
            name: "OTHER"
        }), state, policy);

        expect(createBusCausalityPolicyStateDiagnostics(state, policy)).toMatchObject({
            policy: {
                mode: "throw",
                maxRepeatedSignaturePerCorrelation: 2
            },
            summary: {
                enabled: true,
                correlationCount: 1,
                signatureCount: 2,
                messageCount: 3,
                repeatedSignatureCount: 1,
                atLimitCount: 1,
                overLimitCount: 0,
                maxSignatureCount: 2,
                limit: 2
            },
            trackedCorrelationIds: ["corr-1"],
            correlations: [{
                correlationId: "corr-1",
                signatureCount: 2,
                messageCount: 3,
                repeatedSignatureCount: 1,
                maxSignatureCount: 2,
                signatures: [{
                    signatureDescriptor: {
                        name: "PING",
                        family: "command",
                        room: "workspace.loop",
                        source: {
                            pluginId: "SourceTool",
                            instanceId: "sourceTool"
                        },
                        target: {
                            pluginId: "TargetTool",
                            instanceId: "targetTool"
                        }
                    },
                    count: 2,
                    limit: 2,
                    remaining: 0,
                    atLimit: true,
                    overLimit: false
                }, {
                    signatureDescriptor: {
                        name: "OTHER"
                    },
                    count: 1,
                    limit: 2,
                    remaining: 1,
                    atLimit: false,
                    overLimit: false
                }]
            }]
        });
    });

    it("previews causality guard decision for one message without mutating state", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 2
        };

        applyBusCausalityPolicy(createMessage({
            messageId: "msg-1"
        }), state, policy);

        expect(createBusCausalityPolicyMessageDiagnostics(createMessage({
            messageId: "msg-2"
        }), state, policy)).toMatchObject({
            enabled: true,
            tracked: true,
            correlationId: "corr-1",
            correlationTracked: true,
            signatureDescriptor: {
                name: "PING",
                family: "command",
                room: "workspace.loop"
            },
            currentCount: 1,
            nextCount: 2,
            limit: 2,
            remaining: 1,
            remainingAfterNext: 0,
            atLimit: false,
            overLimit: false,
            wouldReachLimit: true,
            wouldExceedLimit: false,
            ok: true,
            reason: null
        });
        expect(createBusCausalityPolicyStateDiagnostics(state, policy)).toMatchObject({
            summary: {
                messageCount: 1,
                maxSignatureCount: 1
            }
        });

        applyBusCausalityPolicy(createMessage({
            messageId: "msg-2"
        }), state, policy);

        expect(createBusCausalityPolicyMessageDiagnostics(createMessage({
            messageId: "msg-3"
        }), state, policy)).toMatchObject({
            currentCount: 2,
            nextCount: 3,
            remaining: 0,
            remainingAfterNext: 0,
            atLimit: true,
            wouldReachLimit: true,
            wouldExceedLimit: true,
            ok: false,
            reason: "causality-signature-repeat-limit"
        });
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
        expect(bus.getCausalityPolicyDiagnostics()).toMatchObject({
            summary: {
                correlationCount: 1,
                signatureCount: 1,
                messageCount: 1
            }
        });
        expect(bus.getMessageDiagnostics(second)).toMatchObject({
            route: {
                name: "PING",
                family: "command",
                room: "workspace.loop",
                policy: "owner",
                routeFound: false
            },
            causalityPolicy: {
                currentCount: 1,
                nextCount: 2,
                wouldExceedLimit: true,
                ok: false
            }
        });
        expect(() => bus.applyCausalityPolicy(second)).toThrow(
            "Bus causality policy blocked message: causality-signature-repeat-limit"
        );
    });

    it("stores dispatch error diagnostics", () => {
        let bus = new Bus();
        let message = createMessage();
        let error = new Error("handler failed");
        error.causalityPolicyDecision = {
            ok: false,
            reason: "causality-signature-repeat-limit"
        };

        let entry = bus.recordDispatchError(error, message);

        expect(entry).toMatchObject({
            phase: "dispatch",
            errorName: "Error",
            errorMessage: "handler failed",
            message: message,
            causalityPolicyDecision: {
                ok: false,
                reason: "causality-signature-repeat-limit"
            }
        });
        expect(bus.getDispatchErrorLog()).toEqual([entry]);

        bus.clearDispatchErrorLog();

        expect(bus.getDispatchErrorLog()).toEqual([]);
    });

    it("keeps only the latest dispatch error diagnostics", () => {
        let bus = new Bus();

        for (let i = 0; i < 105; i++) {
            bus.recordDispatchError(new Error("handler failed " + i), createMessage({
                messageId: "msg-" + i
            }));
        }

        let log = bus.getDispatchErrorLog();

        expect(log).toHaveLength(100);
        expect(log[0].errorMessage).toBe("handler failed 5");
        expect(log[99].errorMessage).toBe("handler failed 104");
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
