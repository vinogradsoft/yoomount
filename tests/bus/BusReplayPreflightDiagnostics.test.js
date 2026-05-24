import {describe, expect, it} from "vitest";
import {createBusReplayPreflight} from "../../src/bus/BusReplay.js";
import {
    createBusReplayPreflightSummary
} from "../../src/bus/BusReplayPreflightDiagnostics.js";

function createEnvelope(name, meta = {}) {
    return {
        head: "job",
        body: {
            name: name,
            family: "command",
            room: "workspace.document",
            meta: {
                ...meta
            }
        }
    };
}

describe("BusReplayPreflightDiagnostics", () => {

    it("summarizes blocking replay preflight diagnostics", () => {
        let summary = createBusReplayPreflightSummary({
            ok: false,
            senderAvailable: false,
            messageRouterAvailable: true,
            replayableCount: 2,
            skipped: [{
                reason: "not-allowlisted",
                family: "command",
                room: "workspace.other"
            }],
            filterSummary: {
                totalCount: 3,
                replayableCount: 2,
                skippedCount: 1,
                filterDecisionCount: 3,
                allowedByFilterCount: 2,
                blockedByFilterCount: 1,
                skippedReasons: [{
                    reason: "not-allowlisted",
                    count: 1
                }],
                filterReasons: [{
                    reason: "name-not-allowed",
                    count: 1
                }],
                roomMatches: {
                    allow: {
                        count: 1,
                        rules: [{
                            rule: "workspace",
                            count: 1
                        }]
                    },
                    exclude: {
                        count: 0,
                        rules: []
                    }
                }
            },
            missingHandlers: [{
                error: "No route"
            }],
            validationErrors: [{
                error: "Invalid item"
            }],
            causalityPolicyErrors: [{
                index: 2,
                reason: "causality-signature-repeat-limit",
                decision: {
                    correlationId: "corr-loop",
                    signature: "{\"name\":\"LOOP\"}",
                    signatureDescriptor: {
                        name: "LOOP"
                    },
                    count: 2,
                    limit: 1
                }
            }],
            remapPolicyErrors: [{
                code: "conflicting-remap-rule"
            }],
            causalityWarnings: [{
                code: "self-causation",
                index: 0,
                normalizedName: "LOOP",
                causality: {
                    correlationId: "corr-loop",
                    messageId: "msg-a",
                    causationId: "msg-a"
                }
            }, {
                code: "self-causation",
                index: 1,
                normalizedName: "LOOP",
                causality: {
                    correlationId: "corr-loop",
                    messageId: "msg-b",
                    causationId: "msg-b"
                }
            }],
            traceDiagnostics: {
                summary: {
                    totalRecords: 2,
                    traced: 2,
                    untraced: 0,
                    chainCount: 1,
                    uncorrelated: 0,
                    warnings: 1,
                    cycleCount: 1,
                    orphanCount: 0,
                    duplicateMessageIdCount: 0,
                    repeatedSignatureCount: 1,
                    repeatedSignatures: [{
                        correlationId: "corr-loop",
                        signature: "{\"name\":\"LOOP\"}",
                        signatureDescriptor: {
                            name: "LOOP"
                        },
                        count: 2,
                        indexes: [0, 2],
                        messageIds: ["msg-a", "msg-c"]
                    }],
                    warningGroups: [{
                        reason: "causality-cycle",
                        count: 1,
                        indexes: [0],
                        normalizedNames: ["LOOP"],
                        correlationIds: ["corr-loop"],
                        messageIds: ["msg-a", "msg-c"],
                        causationIds: ["msg-c"]
                    }]
                }
            },
            remapDiagnostics: {
                active: true,
                rules: [{}],
                applications: [{}, {}],
                conflicts: [{
                    code: "conflicting-remap-rule"
                }],
                warnings: [{
                    code: "unused-remap-rule"
                }]
            },
            routeDiagnostics: [{
                family: "command",
                room: "workspace.document",
                routeDiagnosticsAvailable: true,
                routeSummary: {
                    routeFound: true,
                    routeType: "owner",
                    fallbackUsed: true,
                    familyFallbackUsed: true,
                    roomFallbackUsed: false
                }
            }, {
                family: "command",
                room: "workspace.document.child",
                routeDiagnosticsAvailable: true,
                error: "No route",
                routeSummary: {
                    routeFound: false,
                    routeType: null
                }
            }, {
                family: "command",
                room: null,
                routeDiagnosticsAvailable: false,
                error: "No route",
                routeDiagnosticsError: "Route diagnostics failed",
                routeSummary: {
                    routeFound: false,
                    routeType: null
                }
            }]
        });

        expect(summary).toEqual({
            ok: false,
            status: "blocked",
            totalCount: 3,
            replayableCount: 2,
            skippedCount: 1,
            senderAvailable: false,
            messageRouterAvailable: true,
            blockingIssueCount: 5,
            blockingReasons: [{
                reason: "sender-unavailable",
                count: 1
            }, {
                reason: "missing-handler",
                count: 1
            }, {
                reason: "validation-error",
                count: 1
            }, {
                reason: "causality-policy-error",
                count: 1
            }, {
                reason: "remap-policy-error",
                count: 1
            }],
            missingHandlerCount: 1,
            validationErrorCount: 1,
            causalityPolicyErrorCount: 1,
            remapPolicyErrorCount: 1,
            causalityPolicyReasons: [{
                reason: "causality-signature-repeat-limit",
                count: 1
            }],
            remapPolicyReasons: [{
                reason: "conflicting-remap-rule",
                count: 1
            }],
            causalityWarningCount: 2,
            causalityWarningReasons: [{
                reason: "self-causation",
                count: 2
            }],
            causality: {
                warningCount: 2,
                warningReasons: [{
                    reason: "self-causation",
                    count: 2
                }],
                warningGroups: [{
                    reason: "self-causation",
                    count: 2,
                    indexes: [0, 1],
                    normalizedNames: ["LOOP"],
                    correlationIds: ["corr-loop"],
                    messageIds: ["msg-a", "msg-b"],
                    causationIds: ["msg-a", "msg-b"]
                }],
                policyErrorCount: 1,
                policyErrorReasons: [{
                    reason: "causality-signature-repeat-limit",
                    count: 1
                }],
                policyErrorCorrelations: [{
                    correlationId: "corr-loop",
                    count: 1
                }],
                policyErrorLimitState: {
                    errorCount: 1,
                    overLimitCount: 1,
                    atLimitBeforeViolationCount: 1,
                    maxObservedCount: 2,
                    maxLimit: 1,
                    maxOverLimitBy: 1
                },
                policyErrorSignatures: [{
                    signature: "{\"name\":\"LOOP\"}",
                    signatureDescriptor: {
                        name: "LOOP"
                    },
                    count: 1,
                    indexes: [2],
                    correlationIds: ["corr-loop"],
                    limit: 1,
                    observedCount: 2,
                    remaining: 0,
                    overLimit: true,
                    overLimitBy: 1
                }],
                policyErrorGraphWarnings: {
                    count: 0,
                    reasons: [],
                    indexes: [],
                    correlationIds: [],
                    messageIds: [],
                    causationIds: [],
                    cycleMessageIds: []
                },
                policySources: {
                    runtime: false,
                    policyPack: false,
                    explicit: false,
                    blockGraphWarnings: []
                },
                trace: {
                    totalRecords: 2,
                    traced: 2,
                    untraced: 0,
                    chainCount: 1,
                    uncorrelated: 0,
                    warningCount: 1,
                    cycleCount: 1,
                    orphanCount: 0,
                    duplicateMessageIdCount: 0,
                    repeatedSignatureCount: 1,
                    repeatedSignatures: [{
                        correlationId: "corr-loop",
                        signature: "{\"name\":\"LOOP\"}",
                        signatureDescriptor: {
                            name: "LOOP"
                        },
                        count: 2,
                        indexes: [0, 2],
                        messageIds: ["msg-a", "msg-c"]
                    }],
                    warningGroups: [{
                        reason: "causality-cycle",
                        count: 1,
                        indexes: [0],
                        normalizedNames: ["LOOP"],
                        correlationIds: ["corr-loop"],
                        messageIds: ["msg-a", "msg-c"],
                        causationIds: ["msg-c"]
                    }]
                }
            },
            remap: {
                active: true,
                ruleCount: 1,
                matchedRuleCount: 0,
                appliedRuleCount: 0,
                applicationCount: 2,
                conflictCount: 1,
                conflictReasons: [{
                    reason: "conflicting-remap-rule",
                    count: 1
                }],
                overrideCount: 0,
                unusedMappingCount: 0,
                unusedRuleCount: 0,
                warningCount: 1,
                warningReasons: [{
                    reason: "unused-remap-rule",
                    count: 1
                }],
                roomMatches: {
                    count: 0,
                    rules: []
                }
            },
            rooms: {
                replayable: {
                    count: 3,
                    roomCount: 2,
                    unscopedCount: 1,
                    rooms: [{
                        room: "workspace.document",
                        count: 1
                    }, {
                        room: "workspace.document.child",
                        count: 1
                    }]
                },
                skipped: {
                    count: 1,
                    roomCount: 1,
                    unscopedCount: 0,
                    rooms: [{
                        room: "workspace.other",
                        count: 1
                    }]
                }
            },
            filter: {
                filterDecisionCount: 3,
                allowedByFilterCount: 2,
                blockedByFilterCount: 1,
                skippedReasons: [{
                    reason: "not-allowlisted",
                    count: 1
                }],
                filterReasons: [{
                    reason: "name-not-allowed",
                    count: 1
                }],
                roomMatches: {
                    allow: {
                        count: 1,
                        rules: [{
                            rule: "workspace",
                            count: 1
                        }]
                    },
                    exclude: {
                        count: 0,
                        rules: []
                    }
                }
            },
            route: {
                diagnosticCount: 3,
                routeFoundCount: 1,
                routeMissingCount: 1,
                ownerRouteCount: 1,
                ownerTargetResolvedCount: 0,
                ownerTargetUnresolvedCount: 0,
                ownerTargetErrors: [],
                fanOutRouteCount: 0,
                unknownRouteCount: 0,
                routeUnavailableCount: 1,
                fallbackRouteCount: 1,
                familyFallbackRouteCount: 1,
                roomFallbackRouteCount: 0,
                routeErrorCount: 2,
                routeDiagnosticsErrorCount: 1,
                routeTypeCounts: [{
                    routeType: "owner",
                    count: 1
                }]
            }
        });
    });

    it("attaches a ready summary to replay preflight results", () => {
        let bus = {
            getSender() {
                return {
                    sendMessage() {
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute() {
                    },
                    getRouteDiagnostics(message) {
                        return {
                            name: message.name,
                            family: message.family,
                            room: message.room,
                            routeFound: true,
                            routeType: "fan-out",
                            delivery: {
                                subscriberCount: 2,
                                routeCount: 2,
                                routes: [{
                                    scope: "exact",
                                    roomKey: message.room
                                }]
                            }
                        };
                    }
                };
            }
        };

        let preflight = createBusReplayPreflight(bus, [{
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            raw: createEnvelope("DOCUMENT_SAVE", {
                id: "ctx-save"
            })
        }], {
            allow: ["DOCUMENT_SAVE"]
        });

        expect(preflight.ok).toBe(true);
        expect(preflight.summary).toMatchObject({
            ok: true,
            status: "ready",
            totalCount: 1,
            replayableCount: 1,
            skippedCount: 0,
            blockingIssueCount: 0,
            rooms: {
                replayable: {
                    count: 1,
                    roomCount: 1,
                    rooms: [{
                        room: "workspace.document",
                        count: 1
                    }]
                },
                skipped: {
                    count: 0,
                    roomCount: 0,
                    rooms: []
                }
            },
            route: {
                diagnosticCount: 1,
                routeFoundCount: 1,
                fanOutRouteCount: 1
            }
        });
    });

});
