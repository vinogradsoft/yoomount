import {describe, expect, it} from "vitest";
import {
    createRecordReplayDebugApi,
    syncRecordReplayDebugApi
} from "../../src/bootstrap/RecordReplayDebugApi.js";

describe("RecordReplayDebugApi", () => {

    it("exposes bus-scoped recordReplay debug accessors", () => {
        let recorderLog = [{
            phase: "send",
            normalizedName: "WORKSPACE_OPEN_CONTEXT",
            raw: {
                head: "job",
                body: {
                    name: "WORKSPACE_OPEN_CONTEXT",
                    meta: {
                        contextId: "ctx-open",
                        messageId: "msg-open",
                        correlationId: "corr-open"
                    }
                }
            }
        }, {
            phase: "send",
            normalizedName: "WORKSPACE_SELECT_CONTEXT",
            raw: {
                head: "job",
                body: {
                    name: "WORKSPACE_SELECT_CONTEXT",
                    meta: {
                        messageId: "msg-select",
                        correlationId: "corr-open",
                        causationId: "msg-open"
                    }
                }
            }
        }];
        let requestedLogKeys = [];
        let registry = {
            id: "registry",
            getDefaultMacroRecordAllowlist() {
                return [];
            },
            createReplayValidationSession() {
                return {
                    validate() {
                        return null;
                    },
                    consume() {
                    }
                };
            }
        };
        let bus = {
            getRecordReplayDebugConfig() {
                return {
                    enabled: true
                };
            },
            getRecorderConfig() {
                return {
                    enabled: true,
                    mode: "macro-record"
                };
            },
            getReplayConfig() {
                return {
                    allow: ["WORKSPACE_OPEN_CONTEXT"],
                    delayMs: 0
                };
            },
            getReplayContributionRegistry() {
                return registry;
            },
            getRecordReplayLog(key) {
                requestedLogKeys.push(key);
                return recorderLog;
            },
            getRecordReplayLogs() {
                return new Map([["__CH_BUS_RECORDER_LOG__", recorderLog]]);
            }
        };
        let api = createRecordReplayDebugApi(() => ({
            bus: bus
        }));

        expect(api.getBus()).toBe(bus);
        expect(api.getDebugConfig()).toEqual({
            enabled: true
        });
        expect(api.getRecorderConfig()).toEqual({
            enabled: true,
            mode: "macro-record"
        });
        expect(api.getReplayConfig()).toEqual({
            allow: ["WORKSPACE_OPEN_CONTEXT"],
            delayMs: 0
        });
        expect(api.getReplayContributionRegistry()).toBe(registry);
        expect(api.getReplayPolicyDiagnostics()).toMatchObject({
            policyPackIds: [],
            allowlist: ["WORKSPACE_OPEN_CONTEXT"],
            filter: {
                allow: ["WORKSPACE_OPEN_CONTEXT"],
                allowFamilies: [],
                allowRooms: [],
                excludeNames: [],
                excludeFamilies: [],
                excludeRooms: [],
                includeTransient: false,
                delayMs: 0
            },
            remap: {
                active: false,
                contextIdCount: 0,
                instanceIdCount: 0,
                ruleCount: 0
            },
            causalityPolicy: {
                sources: {
                    runtime: false,
                    policyPack: false,
                    explicit: false
                }
            }
        });
        expect(api.getRecorderLog()).toBe(recorderLog);
        expect(api.getRecorderLogs()).toEqual(new Map([["__CH_BUS_RECORDER_LOG__", recorderLog]]));
        expect(api.getRecorderSummary()).toMatchObject({
            totalCount: 2,
            recordedCount: 2,
            skippedCount: 0,
            replayableCount: 0,
            recordReasons: [],
            filterReasons: [],
            rooms: {
                recorded: {
                    count: 2,
                    roomCount: 0,
                    unscopedCount: 2,
                    rooms: []
                },
                skipped: {
                    count: 0,
                    roomCount: 0,
                    unscopedCount: 0,
                    rooms: []
                }
            }
        });
        expect(api.getRecorderSummary()).toMatchObject({
            trace: {
                recorded: {
                    totalRecords: 2,
                    traced: 2,
                    untraced: 0,
                    chainCount: 1,
                    warnings: 0,
                    repeatedSignatures: [],
                    warningGroups: []
                },
                skipped: {
                    totalRecords: 0,
                    traced: 0,
                    untraced: 0,
                    chainCount: 0,
                    warnings: 0,
                    repeatedSignatures: [],
                    warningGroups: []
                }
            }
        });
        expect(api.getTraceDiagnostics().chains).toEqual([expect.objectContaining({
            correlationId: "corr-open",
            messageCount: 2,
            rootMessageIds: ["msg-open"],
            edges: [expect.objectContaining({
                fromMessageId: "msg-open",
                toMessageId: "msg-select"
            })]
        })]);
        expect(api.getTraceDiagnostics().summary).toMatchObject({
            totalRecords: 2,
            traced: 2,
            chainCount: 1,
            warnings: 0
        });
        expect(api.getTraceChain("corr-open")).toEqual(expect.objectContaining({
            correlationId: "corr-open",
            messageCount: 2
        }));
        expect(api.getRemapDiagnostics(recorderLog, {
            allow: ["WORKSPACE_OPEN_CONTEXT"],
            remap: {
                contextIds: {
                    "ctx-open": "ctx-live"
                }
            }
        }).applications).toEqual([expect.objectContaining({
            index: 0,
            applied: [expect.objectContaining({
                from: "ctx-open",
                to: "ctx-live"
            })]
        })]);
        expect(api.createPreflightSummary(recorderLog, {
            allow: ["WORKSPACE_OPEN_CONTEXT"]
        })).toMatchObject({
            ok: false,
            status: "blocked",
            totalCount: 2,
            replayableCount: 1,
            skippedCount: 1,
            senderAvailable: false,
            messageRouterAvailable: false,
            blockingReasons: [{
                reason: "sender-unavailable",
                count: 1
            }, {
                reason: "message-router-unavailable",
                count: 1
            }]
        });
        expect(api.getRecorderPreflight("__CH_BUS_RECORDER_LOG__", {
            allow: ["WORKSPACE_OPEN_CONTEXT"]
        })).toMatchObject({
            ok: false,
            replayableCount: 1,
            summary: {
                totalCount: 2,
                replayableCount: 1,
                skippedCount: 1
            }
        });
        expect(api.getRecorderPreflightSummary("__CH_BUS_RECORDER_LOG__", {
            allow: ["WORKSPACE_OPEN_CONTEXT"]
        })).toMatchObject({
            ok: false,
            status: "blocked",
            totalCount: 2,
            replayableCount: 1,
            skippedCount: 1
        });
        expect(requestedLogKeys).toContain("__CH_BUS_RECORDER_LOG__");
    });

    it("syncs the grouped debug namespace only when recordReplay.debug is enabled", () => {
        let target = {
            __CH_BOOTSTRAP_DEBUG__: {}
        };
        let enabledBus = {
            getRecordReplayDebugConfig() {
                return {
                    enabled: true
                };
            },
            getRecordReplayLog() {
                return [];
            },
            getRecordReplayLogs() {
                return new Map();
            }
        };

        syncRecordReplayDebugApi(target, () => ({
            bus: enabledBus
        }));
        expect(target.__CH_BOOTSTRAP_DEBUG__.recordReplay).toBeTruthy();
        expect(target.__CH_BOOTSTRAP_DEBUG__.recordReplay.getBus()).toBe(enabledBus);

        syncRecordReplayDebugApi(target, () => ({
            bus: {
                getRecordReplayDebugConfig() {
                    return {
                        enabled: false
                    };
                }
            }
        }));
        expect(target.__CH_BOOTSTRAP_DEBUG__.recordReplay).toBeUndefined();
    });

});
