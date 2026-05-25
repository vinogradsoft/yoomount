// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import BusDispatcher from "../../src/bus/BusDispatcher.js";
import {
    applyBusCausalityPolicy,
    BUS_CAUSALITY_GRAPH_WARNING_CODES,
    BUS_CAUSALITY_REPLAY_WARNING_CODES,
    createBusCausalityGraphWarningSummary,
    createBusCausalityPolicyMessageDiagnostics,
    createBusCausalityPolicyState,
    createBusCausalityPolicyStateDiagnostics,
    createBusCausalitySignature,
    createBusCausalitySignatureDescriptor,
    mergeBusCausalityPolicyConfig,
    normalizeBusCausalityPolicy
} from "../../src/bus/BusCausalityPolicy.js";

function createMessage({
    name = "PING",
    family = "command",
    room = "workspace.loop",
    messageId = "msg-1",
    correlationId = "corr-1",
    causationId = null,
    source = {
        pluginId: "SourceTool",
        instanceId: "sourceTool"
    },
    target = {
        pluginId: "TargetTool",
        instanceId: "targetTool"
    }
} = {}) {
    let message = {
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
    if (causationId != null) {
        message.meta.causationId = causationId;
    }
    return message;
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

    it("describes live causality graph warnings per correlation", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 10
        };

        applyBusCausalityPolicy(createMessage({
            name: "ROOT",
            messageId: "msg-a"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            name: "CHILD",
            messageId: "msg-b",
            causationId: "msg-a"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            name: "ORPHAN",
            messageId: "msg-c",
            causationId: "missing-parent"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            name: "DUPLICATE",
            messageId: "msg-b"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            name: "SELF",
            messageId: "msg-self",
            causationId: "msg-self"
        }), state, policy);

        let diagnostics = createBusCausalityPolicyStateDiagnostics(state, policy);

        expect(diagnostics.summary).toMatchObject({
            trackedMessageCount: 5,
            causalityWarningCount: 3,
            causalityCycleCount: 0,
            orphanCausationCount: 1,
            duplicateMessageIdCount: 1,
            selfCausationCount: 1,
            missingMessageIdCount: 0
        });
        expect(diagnostics.correlations[0].causalityGraph).toMatchObject({
            trackedMessageCount: 5,
            rootMessageIds: ["msg-a", "msg-b"],
            orphanMessageIds: ["msg-c"],
            duplicateMessageIds: ["msg-b"],
            edges: [{
                fromMessageId: "msg-a",
                toMessageId: "msg-b",
                fromIndex: 0,
                toIndex: 1
            }],
            warningCount: 3,
            warnings: [{
                code: "repeated-message-id",
                messageId: "msg-b",
                firstIndex: 1
            }, {
                code: "orphan-causation",
                messageId: "msg-c",
                causationId: "missing-parent"
            }, {
                code: "self-causation",
                messageId: "msg-self",
                causationId: "msg-self"
            }]
        });
    });

    it("detects causality graph cycles in live diagnostics", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 10
        };

        applyBusCausalityPolicy(createMessage({
            name: "A",
            messageId: "msg-a",
            causationId: "msg-c"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            name: "B",
            messageId: "msg-b",
            causationId: "msg-a"
        }), state, policy);
        applyBusCausalityPolicy(createMessage({
            name: "C",
            messageId: "msg-c",
            causationId: "msg-b"
        }), state, policy);

        let diagnostics = createBusCausalityPolicyStateDiagnostics(state, policy);

        expect(diagnostics.summary).toMatchObject({
            trackedMessageCount: 3,
            causalityWarningCount: 1,
            causalityCycleCount: 1,
            orphanCausationCount: 0
        });
        expect(diagnostics.correlations[0].causalityGraph).toMatchObject({
            cycleCount: 1,
            warnings: [{
                code: "causality-cycle",
                cycleMessageIds: ["msg-a", "msg-c", "msg-b"]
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
            causalityGraph: {
                trackedMessageCount: 1,
                nextTrackedMessageCount: 2,
                wouldCreateOrphan: false,
                wouldCreateCycle: false,
                warningCount: 0,
                warnings: []
            },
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
            causalityGraph: {
                trackedMessageCount: 2,
                nextTrackedMessageCount: 3
            },
            ok: false,
            reason: "causality-signature-repeat-limit"
        });
    });

    it("previews causality graph warnings without mutating state", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 10
        };

        applyBusCausalityPolicy(createMessage({
            name: "ROOT",
            messageId: "msg-a"
        }), state, policy);

        expect(createBusCausalityPolicyMessageDiagnostics(createMessage({
            name: "ORPHAN",
            messageId: "msg-b",
            causationId: "missing-parent"
        }), state, policy)).toMatchObject({
            causalityGraph: {
                trackedMessageCount: 1,
                nextTrackedMessageCount: 2,
                messageId: "msg-b",
                causationId: "missing-parent",
                wouldTrack: true,
                wouldRepeatMessageId: false,
                wouldSelfCause: false,
                wouldCreateOrphan: true,
                wouldCreateCycle: false,
                warningCount: 1,
                warnings: [{
                    code: "orphan-causation",
                    messageId: "msg-b",
                    causationId: "missing-parent"
                }]
            }
        });

        expect(createBusCausalityPolicyStateDiagnostics(state, policy)).toMatchObject({
            summary: {
                trackedMessageCount: 1,
                causalityWarningCount: 0
            }
        });
    });

    it("can promote configured graph warnings to blocking policy errors", () => {
        let state = createBusCausalityPolicyState();
        let policy = {
            maxRepeatedSignaturePerCorrelation: 10,
            blockGraphWarnings: ["self-causation", "causality-cycle"]
        };

        expect(normalizeBusCausalityPolicy({
            blockGraphWarnings: true
        }).blockGraphWarnings).toEqual(BUS_CAUSALITY_GRAPH_WARNING_CODES);

        let preview = createBusCausalityPolicyMessageDiagnostics(createMessage({
            name: "SELF",
            messageId: "msg-self",
            causationId: "msg-self"
        }), state, policy);

        expect(preview).toMatchObject({
            ok: false,
            reason: "causality-graph-warning",
            wouldBlockGraphWarning: true,
            blockedGraphWarnings: [{
                code: "self-causation",
                messageId: "msg-self",
                causationId: "msg-self"
            }],
            blockedGraphWarningSummary: {
                count: 1,
                reasons: [{
                    reason: "self-causation",
                    count: 1
                }],
                indexes: [0],
                messageIds: ["msg-self"],
                causationIds: ["msg-self"],
                cycleMessageIds: []
            },
            causalityGraph: {
                wouldSelfCause: true,
                warningCount: 1
            }
        });
        expect(createBusCausalityPolicyStateDiagnostics(state, policy)).toMatchObject({
            summary: {
                trackedMessageCount: 0,
                causalityWarningCount: 0
            }
        });

        expect(applyBusCausalityPolicy(createMessage({
            name: "SELF",
            messageId: "msg-self",
            causationId: "msg-self"
        }), state, policy)).toMatchObject({
            ok: false,
            reason: "causality-graph-warning",
            blockedGraphWarnings: [{
                code: "self-causation",
                messageId: "msg-self",
                causationId: "msg-self"
            }],
            blockedGraphWarningSummary: {
                count: 1,
                reasons: [{
                    reason: "self-causation",
                    count: 1
                }],
                indexes: [0],
                messageIds: ["msg-self"],
                causationIds: ["msg-self"],
                cycleMessageIds: []
            }
        });
        expect(createBusCausalityPolicyStateDiagnostics(state, policy)).toMatchObject({
            summary: {
                trackedMessageCount: 0,
                causalityWarningCount: 0
            }
        });
    });

    it("rejects unknown graph warning codes in strict causality policy", () => {
        expect(() => normalizeBusCausalityPolicy({
            blockGraphWarnings: ["causality-cyle"]
        })).toThrow("Unknown causality graph warning code: causality-cyle");

        expect(() => mergeBusCausalityPolicyConfig({
            blockGraphWarnings: ["self-causation"]
        }, {
            blockGraphWarnings: ["unknown-warning"]
        }, {
            blockGraphWarnings: "merge"
        })).toThrow("Unknown causality graph warning code: unknown-warning");

        expect(normalizeBusCausalityPolicy({
            blockGraphWarnings: [
                "self-causation",
                "self-causation",
                "",
                null,
                "causality-cycle"
            ]
        }).blockGraphWarnings).toEqual(["self-causation", "causality-cycle"]);
    });

    it("normalizes replay warning codes separately from live graph warnings", () => {
        expect(normalizeBusCausalityPolicy({
            blockReplayWarnings: true
        }).blockReplayWarnings).toEqual(BUS_CAUSALITY_REPLAY_WARNING_CODES);

        expect(normalizeBusCausalityPolicy({
            blockReplayWarnings: [
                "causation-without-correlation",
                "causation-without-correlation",
                "",
                "repeated-causality-key"
            ]
        }).blockReplayWarnings).toEqual([
            "causation-without-correlation",
            "repeated-causality-key"
        ]);

        expect(() => normalizeBusCausalityPolicy({
            blockReplayWarnings: ["missing-replay-warning"]
        })).toThrow("Unknown causality replay warning code: missing-replay-warning");
    });

    it("summarizes causality graph warnings for debug surfaces", () => {
        expect(createBusCausalityGraphWarningSummary([{
            code: "causality-cycle",
            index: 3,
            messageId: "msg-c",
            causationId: "msg-b",
            cycleMessageIds: ["msg-a", "msg-b", "msg-c"]
        }, {
            code: "self-causation",
            index: 2,
            messageId: "msg-self",
            causationId: "msg-self"
        }, {
            code: "causality-cycle",
            index: 5,
            messageId: "msg-d",
            causationId: "msg-c",
            cycleMessageIds: ["msg-c", "msg-d"]
        }])).toEqual({
            count: 3,
            reasons: [{
                reason: "causality-cycle",
                count: 2
            }, {
                reason: "self-causation",
                count: 1
            }],
            indexes: [2, 3, 5],
            messageIds: ["msg-c", "msg-self", "msg-d"],
            causationIds: ["msg-b", "msg-self", "msg-c"],
            cycleMessageIds: ["msg-a", "msg-b", "msg-c", "msg-d"]
        });
    });

    it("merges causality policy defaults while letting explicit warning lists replace defaults", () => {
        let runtimeAndPack = mergeBusCausalityPolicyConfig({
            maxRepeatedSignaturePerCorrelation: 7,
            blockGraphWarnings: ["self-causation"],
            blockReplayWarnings: ["causation-without-correlation"]
        }, {
            blockGraphWarnings: ["causality-cycle"],
            blockReplayWarnings: ["repeated-causality-key"]
        }, {
            blockGraphWarnings: "merge",
            blockReplayWarnings: "merge"
        });

        expect(runtimeAndPack).toMatchObject({
            maxRepeatedSignaturePerCorrelation: 7,
            blockGraphWarnings: ["self-causation", "causality-cycle"],
            blockReplayWarnings: ["causation-without-correlation", "repeated-causality-key"]
        });

        expect(mergeBusCausalityPolicyConfig(runtimeAndPack, {
            blockGraphWarnings: [],
            blockReplayWarnings: []
        }, {
            blockGraphWarnings: "replace",
            blockReplayWarnings: "replace"
        })).toMatchObject({
            maxRepeatedSignaturePerCorrelation: 7,
            blockGraphWarnings: [],
            blockReplayWarnings: []
        });

        expect(mergeBusCausalityPolicyConfig(runtimeAndPack, false)).toMatchObject({
            mode: "off",
            blockGraphWarnings: []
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
