import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../src/bus/BusRouter.js";
import {
    createBusReplayPreflight,
    replayBusRecords
} from "../../src/bus/BusReplay.js";
import {createReplayContributionRegistry} from "../../src/bus/ReplayContributionRegistry.js";
import {createRecordReplayDebugApi} from "../../src/bootstrap/RecordReplayDebugApi.js";
import {createRuntimeDebugApi} from "../../src/bootstrap/RuntimeDebugApi.js";
import ReplayPresetCatalog from "../../src/bootstrap/ReplayPresetCatalog.js";

function createDefinition(transport = {}) {
    return {
        transport: {
            accept: transport.accept || {},
            publish: transport.publish || {},
            subscribe: transport.subscribe || {}
        }
    };
}

function createRuntimePlugin({
    pluginId,
    instanceId,
    transport = {},
    acceptHandlers = {},
    subscribeHandlers = {}
}) {
    return {
        getPluginId() {
            return pluginId;
        },
        getInstanceId() {
            return instanceId;
        },
        getDefinitionDescriptor() {
            return createDefinition(transport);
        },
        getTransportHandlers() {
            return {
                accept: acceptHandlers,
                subscribe: subscribeHandlers
            };
        }
    };
}

function createRecord(name, family, room, meta = {}) {
    return {
        phase: "send",
        normalizedName: name,
        family: family,
        room: room,
        raw: {
            head: "job",
            body: {
                name: name,
                family: family,
                room: room,
                meta: {
                    ...meta
                }
            }
        }
    };
}

describe("RoomGroupCooperation", () => {

    it("routes cooperating room groups without hardcoded plugin names or sibling leakage", async () => {
        let router = new BusRouter();
        let vectorSetWidth = vi.fn();
        let markdownSetWidth = vi.fn();
        let vectorBranchSelection = vi.fn();
        let vectorExactSelection = vi.fn();
        let markdownBranchSelection = vi.fn();

        let vectorEditor = createRuntimePlugin({
            pluginId: "VectorEditor",
            instanceId: "vectorEditorA",
            transport: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.vector.selection"
                    }
                },
                publish: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector"
                    }
                }
            },
            acceptHandlers: {
                SET_WIDTH: vectorSetWidth
            }
        });
        let markdownEditor = createRuntimePlugin({
            pluginId: "MarkdownEditor",
            instanceId: "markdownEditorA",
            transport: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.markdown.selection"
                    }
                },
                publish: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.markdown"
                    }
                }
            },
            acceptHandlers: {
                SET_WIDTH: markdownSetWidth
            }
        });
        let vectorWidthPanel = createRuntimePlugin({
            pluginId: "WidthPanel",
            instanceId: "vectorWidthPanel",
            transport: {
                subscribe: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector",
                        scope: "branch"
                    }
                }
            },
            subscribeHandlers: {
                SELECTION_CHANGED: vectorBranchSelection
            }
        });
        let vectorExactPanel = createRuntimePlugin({
            pluginId: "SelectionInspector",
            instanceId: "vectorSelectionInspector",
            transport: {
                subscribe: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector.selection"
                    }
                }
            },
            subscribeHandlers: {
                SELECTION_CHANGED: vectorExactSelection
            }
        });
        let markdownPanel = createRuntimePlugin({
            pluginId: "WidthPanel",
            instanceId: "markdownWidthPanel",
            transport: {
                subscribe: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.markdown",
                        scope: "branch"
                    }
                }
            },
            subscribeHandlers: {
                SELECTION_CHANGED: markdownBranchSelection
            }
        });

        router.registerPlugin(vectorEditor);
        router.registerPlugin(markdownEditor);
        router.subscribeDeclaredMessages(vectorWidthPanel);
        router.subscribeDeclaredMessages(vectorExactPanel);
        router.subscribeDeclaredMessages(markdownPanel);

        let vectorSelectionMessage = {
            name: "SELECTION_CHANGED",
            family: "fact",
            room: "editor.vector.selection",
            payload: {
                objectId: "rect-1"
            }
        };
        let markdownSelectionMessage = {
            name: "SELECTION_CHANGED",
            family: "fact",
            room: "editor.markdown.selection",
            payload: {
                blockId: "heading-1"
            }
        };

        router.dispatch(vectorSelectionMessage);
        expect(vectorBranchSelection).toHaveBeenCalledWith(vectorSelectionMessage);
        expect(vectorExactSelection).toHaveBeenCalledWith(vectorSelectionMessage);
        expect(markdownBranchSelection).not.toHaveBeenCalled();

        router.dispatch(markdownSelectionMessage);
        expect(markdownBranchSelection).toHaveBeenCalledWith(markdownSelectionMessage);
        expect(vectorBranchSelection).toHaveBeenCalledTimes(1);
        expect(vectorExactSelection).toHaveBeenCalledTimes(1);

        let vectorWidthCommand = {
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection",
            payload: {
                width: 120
            }
        };
        let markdownWidthCommand = {
            name: "SET_WIDTH",
            family: "command",
            room: "editor.markdown.selection",
            payload: {
                width: 80
            }
        };

        router.dispatch(vectorWidthCommand);
        router.dispatch(markdownWidthCommand);

        expect(vectorSetWidth).toHaveBeenCalledWith(vectorWidthCommand);
        expect(markdownSetWidth).toHaveBeenCalledWith(markdownWidthCommand);

        expect(router.getRouteDiagnostics(vectorWidthCommand)).toMatchObject({
            routeFound: true,
            routeType: "owner",
            selected: {
                roomKey: "editor.vector.selection",
                fallback: false
            },
            owner: {
                pluginId: "VectorEditor",
                instanceId: "vectorEditorA"
            }
        });
        expect(router.getRouteDiagnostics({
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection.child"
        })).toMatchObject({
            routeFound: false,
            selected: null,
            attempts: [{
                roomKey: "editor.vector.selection.child",
                fallback: false,
                reason: "room-route-missing"
            }]
        });

        expect(router.getRouteDiagnostics(vectorSelectionMessage)).toMatchObject({
            routeFound: true,
            routeType: "fan-out",
            selected: {
                roomKey: "editor.vector",
                roomFallback: true
            },
            delivery: {
                subscriberCount: 2,
                routes: expect.arrayContaining([
                    expect.objectContaining({
                        scope: "exact",
                        roomKey: "editor.vector.selection",
                        subscriberCount: 1
                    }),
                    expect.objectContaining({
                        scope: "branch",
                        roomKey: "editor.vector",
                        subscriberCount: 1
                    })
                ])
            },
            publisher: {
                pluginId: "VectorEditor",
                instanceId: "vectorEditorA"
            }
        });

        let sent = [];
        let bus = {
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return router;
            }
        };
        let records = [
            createRecord("SELECTION_CHANGED", "fact", "editor.vector.selection", {
                objectId: "rect-1"
            }),
            createRecord("SET_WIDTH", "command", "editor.vector.selection", {
                width: 120
            }),
            createRecord("SET_WIDTH", "command", "editor.markdown.selection", {
                width: 80
            })
        ];

        let preflight = createBusReplayPreflight(bus, records, {
            allowRooms: ["editor.vector"],
            delayMs: 0
        });

        expect(preflight.ok).toBe(true);
        expect(preflight.replayableCount).toBe(2);
        expect(preflight.skipped).toEqual([
            expect.objectContaining({
                index: 2,
                normalizedName: "SET_WIDTH",
                room: "editor.markdown.selection",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        ]);
        expect(preflight.filterSummary.roomMatches.allow).toEqual({
            count: 2,
            rules: [{
                rule: "editor.vector",
                count: 2
            }]
        });
        expect(preflight.routeDiagnostics).toEqual([
            expect.objectContaining({
                normalizedName: "SELECTION_CHANGED",
                room: "editor.vector.selection",
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "fan-out",
                    fallbackUsed: true,
                    recipientCount: 2,
                    deliveryScopes: expect.arrayContaining(["exact", "branch"])
                })
            }),
            expect.objectContaining({
                normalizedName: "SET_WIDTH",
                room: "editor.vector.selection",
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "owner",
                    fallbackUsed: false,
                    recipientCount: 1,
                    owner: {
                        pluginId: "VectorEditor",
                        instanceId: "vectorEditorA"
                    }
                })
            })
        ]);
        expect(preflight.summary.rooms).toMatchObject({
            replayable: {
                roomCount: 1,
                rooms: [{
                    room: "editor.vector.selection",
                    count: 2
                }]
            },
            skipped: {
                roomCount: 1,
                rooms: [{
                    room: "editor.markdown.selection",
                    count: 1
                }]
            }
        });

        let replay = await replayBusRecords(bus, records, {
            allowRooms: ["editor.vector"],
            delayMs: 0
        });

        expect(replay.ok).toBe(true);
        expect(sent.map((raw) => raw.body)).toEqual([
            {
                name: "SELECTION_CHANGED",
                family: "fact",
                room: "editor.vector.selection",
                meta: {
                    objectId: "rect-1"
                }
            },
            {
                name: "SET_WIDTH",
                family: "command",
                room: "editor.vector.selection",
                meta: {
                    width: 120
                }
            }
        ]);
    });

    it("exposes room-branch macro policy through runtime and recordReplay debug APIs", () => {
        let router = new BusRouter();
        let vectorSetWidth = vi.fn();
        let vectorBranchSelection = vi.fn();
        let markdownSetWidth = vi.fn();
        let sent = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "vector-room-flow",
                getReplayPolicyConfig() {
                    return {
                        allowRooms: ["editor.vector"],
                        causalityPolicy: {
                            blockGraphWarnings: ["causality-cycle"]
                        }
                    };
                }
            }]
        });

        let vectorEditor = createRuntimePlugin({
            pluginId: "VectorEditor",
            instanceId: "vectorEditorA",
            transport: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.vector.selection"
                    }
                },
                publish: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector"
                    }
                }
            },
            acceptHandlers: {
                SET_WIDTH: vectorSetWidth
            }
        });
        let markdownEditor = createRuntimePlugin({
            pluginId: "MarkdownEditor",
            instanceId: "markdownEditorA",
            transport: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.markdown.selection"
                    }
                }
            },
            acceptHandlers: {
                SET_WIDTH: markdownSetWidth
            }
        });
        let vectorWidthPanel = createRuntimePlugin({
            pluginId: "WidthPanel",
            instanceId: "vectorWidthPanel",
            transport: {
                subscribe: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector",
                        scope: "branch"
                    }
                }
            },
            subscribeHandlers: {
                SELECTION_CHANGED: vectorBranchSelection
            }
        });

        router.registerPlugin(vectorEditor);
        router.registerPlugin(markdownEditor);
        router.subscribeDeclaredMessages(vectorWidthPanel);

        let records = [
            createRecord("SELECTION_CHANGED", "fact", "editor.vector.selection", {
                messageId: "vector-a",
                correlationId: "corr-vector",
                causationId: "vector-b"
            }),
            createRecord("SET_WIDTH", "command", "editor.vector.selection", {
                messageId: "vector-b",
                correlationId: "corr-vector",
                causationId: "vector-a"
            }),
            createRecord("SET_WIDTH", "command", "editor.markdown.selection", {
                messageId: "markdown-a",
                correlationId: "corr-markdown"
            })
        ];
        let bus = {
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return router;
            },
            getReplayContributionRegistry() {
                return registry;
            },
            getRecordReplayDebugConfig() {
                return {
                    enabled: true
                };
            },
            getRecordReplayLog() {
                return records;
            },
            getRecordReplayLogs() {
                return new Map([["__CH_BUS_RECORDER_LOG__", records]]);
            },
            getDispatchErrorLog() {
                return [];
            }
        };
        let runtime = {
            config: {
                getPluginAssemblyDiagnostics() {
                    return {
                        healthy: true,
                        summary: {
                            issues: 0,
                            errors: 0,
                            warnings: 0
                        },
                        issues: []
                    };
                },
                getLayoutDiagnostics() {
                    return {
                        healthy: true,
                        summary: {
                            issues: 0,
                            errors: 0,
                            warnings: 0
                        },
                        issues: []
                    };
                },
                getThemeDiagnostics() {
                    return {
                        healthy: true,
                        summary: {
                            templates: 0,
                            issues: 0,
                            errors: 0,
                            warnings: 0
                        },
                        issues: []
                    };
                }
            },
            bus: bus
        };
        let runtimeDebug = createRuntimeDebugApi(() => runtime);
        let recordReplayDebug = createRecordReplayDebugApi(() => runtime);

        expect(runtimeDebug.getReplayPolicyDiagnostics()).toMatchObject({
            policyPackIds: ["vector-room-flow"],
            filter: {
                allowRooms: ["editor.vector"]
            },
            causalityPolicy: {
                sources: {
                    runtime: false,
                    policyPack: true,
                    explicit: false
                },
                policy: {
                    blockGraphWarnings: ["causality-cycle"]
                }
            }
        });
        expect(runtimeDebug.getHealth()).toMatchObject({
            healthy: true,
            summary: {
                replayPolicyPackCount: 1,
                replayAllowlistCount: 0,
                replayRemapActive: false,
                replayRemapRuleCount: 0,
                replayCausalityPolicyRuntime: false,
                replayCausalityPolicyPolicyPack: true,
                replayCausalityPolicyExplicit: false,
                replayCausalityBlockGraphWarningsAll: false,
                replayCausalityBlockGraphWarningCount: 1
            },
            checks: {
                replayPolicy: {
                    healthy: true,
                    summary: {
                        policyPackCount: 1,
                        allowlistCount: 0,
                        causalityPolicyPolicyPack: true,
                        causalityBlockGraphWarningCount: 1
                    }
                }
            }
        });

        let preflight = recordReplayDebug.getRecorderPreflight("__CH_BUS_RECORDER_LOG__");

        expect(preflight.ok).toBe(false);
        expect(preflight.replayableCount).toBe(2);
        expect(preflight.skipped).toEqual([
            expect.objectContaining({
                index: 2,
                normalizedName: "SET_WIDTH",
                room: "editor.markdown.selection",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        ]);
        expect(preflight.filterSummary.roomMatches.allow).toEqual({
            count: 2,
            rules: [{
                rule: "editor.vector",
                count: 2
            }]
        });
        expect(preflight.causalityPolicyErrors).toEqual([
            expect.objectContaining({
                index: 1,
                normalizedName: "SET_WIDTH",
                room: "editor.vector.selection",
                reason: "causality-graph-warning",
                correlationId: "corr-vector",
                blockedGraphWarningSummary: expect.objectContaining({
                    count: 1,
                    reasons: [{
                        reason: "causality-cycle",
                        count: 1
                    }],
                    cycleMessageIds: ["vector-a", "vector-b"]
                })
            })
        ]);
        expect(preflight.summary).toMatchObject({
            ok: false,
            status: "blocked",
            replayableCount: 2,
            skippedCount: 1,
            blockingReasons: [{
                reason: "causality-policy-error",
                count: 1
            }],
            rooms: {
                replayable: {
                    roomCount: 1,
                    rooms: [{
                        room: "editor.vector.selection",
                        count: 2
                    }]
                },
                skipped: {
                    roomCount: 1,
                    rooms: [{
                        room: "editor.markdown.selection",
                        count: 1
                    }]
                }
            },
            causality: {
                policyErrorCount: 1,
                policySources: {
                    runtime: false,
                    policyPack: true,
                    explicit: false,
                    blockGraphWarnings: ["causality-cycle"]
                },
                policyErrorGraphWarnings: expect.objectContaining({
                    count: 1,
                    correlationIds: ["corr-vector"],
                    cycleMessageIds: ["vector-a", "vector-b"]
                })
            }
        });
        expect(preflight.routeDiagnostics).toEqual([
            expect.objectContaining({
                normalizedName: "SELECTION_CHANGED",
                room: "editor.vector.selection",
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "fan-out",
                    recipientCount: 1
                })
            }),
            expect.objectContaining({
                normalizedName: "SET_WIDTH",
                room: "editor.vector.selection",
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "owner",
                    recipientCount: 1,
                    owner: {
                        pluginId: "VectorEditor",
                        instanceId: "vectorEditorA"
                    }
                })
            })
        ]);
        expect(sent).toEqual([]);
    });

    it("uses a project replay preset as the room-branch macro contract", () => {
        let router = new BusRouter();
        let vectorSetWidth = vi.fn();
        let markdownSetWidth = vi.fn();
        let vectorBranchSelection = vi.fn();
        let catalog = new ReplayPresetCatalog();
        let [projectPreset] = catalog.resolvePresets([{
            id: "project-vector-room",
            macroRecordAllowlists: {
                default: ["SELECTION_CHANGED"],
                session: ["SELECTION_CHANGED", "SET_WIDTH"]
            },
            recorder: {
                allowFamilies: ["fact", "command"],
                allowRooms: ["editor.vector"]
            },
            replay: {
                allowRooms: ["editor.vector"],
                causalityPolicy: {
                    blockGraphWarnings: ["causality-cycle"]
                }
            }
        }]);
        let registry = createReplayContributionRegistry({
            policyPacks: [projectPreset.policyPack]
        });

        let vectorEditor = createRuntimePlugin({
            pluginId: "VectorEditor",
            instanceId: "vectorEditorA",
            transport: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.vector.selection"
                    }
                },
                publish: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector"
                    }
                }
            },
            acceptHandlers: {
                SET_WIDTH: vectorSetWidth
            }
        });
        let markdownEditor = createRuntimePlugin({
            pluginId: "MarkdownEditor",
            instanceId: "markdownEditorA",
            transport: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.markdown.selection"
                    }
                }
            },
            acceptHandlers: {
                SET_WIDTH: markdownSetWidth
            }
        });
        let vectorWidthPanel = createRuntimePlugin({
            pluginId: "WidthPanel",
            instanceId: "vectorWidthPanel",
            transport: {
                subscribe: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector",
                        scope: "branch"
                    }
                }
            },
            subscribeHandlers: {
                SELECTION_CHANGED: vectorBranchSelection
            }
        });

        router.registerPlugin(vectorEditor);
        router.registerPlugin(markdownEditor);
        router.subscribeDeclaredMessages(vectorWidthPanel);

        let records = [
            createRecord("SELECTION_CHANGED", "fact", "editor.vector.selection", {
                messageId: "vector-select",
                correlationId: "corr-vector",
                causationId: "vector-width"
            }),
            createRecord("SET_WIDTH", "command", "editor.vector.selection", {
                messageId: "vector-width",
                correlationId: "corr-vector",
                causationId: "vector-select"
            }),
            createRecord("SET_WIDTH", "command", "editor.markdown.selection", {
                messageId: "markdown-width",
                correlationId: "corr-markdown"
            })
        ];
        let bus = {
            getSender() {
                return {
                    sendMessage() {
                    }
                };
            },
            getMessageRouter() {
                return router;
            },
            getReplayContributionRegistry() {
                return registry;
            }
        };

        expect(registry.getDefaultMacroRecordAllowlist()).toEqual(["SELECTION_CHANGED"]);
        expect(registry.getDefaultMacroReplayAllowlist()).toEqual(["SELECTION_CHANGED"]);
        expect(registry.getReplayPolicyConfig()).toMatchObject({
            allowRooms: ["editor.vector"],
            causalityPolicy: {
                blockGraphWarnings: ["causality-cycle"]
            }
        });
        expect(registry.getRecorderPolicyConfig()).toMatchObject({
            allowFamilies: ["fact", "command"],
            allowRooms: ["editor.vector"]
        });

        let preflight = createBusReplayPreflight(bus, records, {
            allow: projectPreset.macroRecordAllowlists.session
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.replayableCount).toBe(2);
        expect(preflight.skipped).toEqual([
            expect.objectContaining({
                index: 2,
                normalizedName: "SET_WIDTH",
                room: "editor.markdown.selection",
                reason: "not-allowlisted",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        ]);
        expect(preflight.summary).toMatchObject({
            status: "blocked",
            replayableCount: 2,
            skippedCount: 1,
            rooms: {
                replayable: {
                    rooms: [{
                        room: "editor.vector.selection",
                        count: 2
                    }]
                },
                skipped: {
                    rooms: [{
                        room: "editor.markdown.selection",
                        count: 1
                    }]
                }
            },
            causality: {
                policyErrorCount: 1,
                policySources: {
                    policyPack: true,
                    blockGraphWarnings: ["causality-cycle"]
                },
                policyErrorGraphWarnings: expect.objectContaining({
                    cycleMessageIds: ["vector-select", "vector-width"]
                })
            }
        });
        expect(preflight.routeDiagnostics).toEqual([
            expect.objectContaining({
                normalizedName: "SELECTION_CHANGED",
                routeSummary: expect.objectContaining({
                    routeType: "fan-out",
                    recipientCount: 1
                })
            }),
            expect.objectContaining({
                normalizedName: "SET_WIDTH",
                routeSummary: expect.objectContaining({
                    routeType: "owner",
                    owner: {
                        pluginId: "VectorEditor",
                        instanceId: "vectorEditorA"
                    }
                })
            })
        ]);
    });

});
