import {describe, expect, it, vi} from "vitest";
import {
    createReplayContributionRegistry
} from "../../src/bus/ReplayContributionRegistry.js";
import PLATFORM_UI_REPLAY_POLICY_PACK from "../../src/bus/PlatformUiReplayPolicyPack.js";
import {
    createWorkspaceReplayContributionRegistry
} from "../../src/bus/WorkspaceReplayPreset.js";
import {
    CREATE_MENU_ITEMS,
    createPlatformUiJobMessage,
    INSTRUMENTS_TOGGLE_PLUGIN
} from "../../src/bus/PlatformUiMessageNames.js";
import {
    createBusReplayPreflight,
    replayBusRecords
} from "../../src/bus/BusReplay.js";
import BusRouter from "../../src/bus/BusRouter.js";
import {
    WORKSPACE_CLOSE_CONTEXT,
    WORKSPACE_OPEN_CONTEXT,
    WORKSPACE_SELECT_CONTEXT,
    WORKSPACE_SET_ACTIVE_VIEW
} from "../../src/planning/WorkspacePlanningIntentNames.js";

function createEnvelope(name, meta = {}) {
    return {
        head: "job",
        body: {
            name: name,
            meta: {
                ...meta
            }
        }
    };
}

function createReplayCommandEnvelope(name, {
    room = "workspace.document",
    meta = {}
} = {}) {
    return {
        head: "job",
        body: {
            name: name,
            family: "command",
            room: room,
            meta: {
                ...meta
            }
        }
    };
}

function createReplayOwnerPlugin(messageName, {
    pluginId,
    instanceId,
    room = "workspace.document"
}) {
    return {
        pluginId: pluginId,
        handler: vi.fn(),
        getInstanceId() {
            return instanceId;
        },
        getDefinitionDescriptor() {
            return {
                transport: {
                    accept: {
                        [messageName]: {
                            family: "command",
                            room: room
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            };
        },
        getTransportHandlers() {
            return {
                accept: {
                    [messageName]: this.handler
                },
                subscribe: {}
            };
        }
    };
}

function createReplayBusWithRouter(router) {
    return {
        getSender() {
            return {
                sendMessage() {
                }
            };
        },
        getMessageRouter() {
            return router;
        }
    };
}

describe("BusReplay", () => {

    it("replays through injected contribution packs without workspace-specific hardcoding", async () => {
        let prepared = [];
        let waited = [];
        let consumed = [];
        let sent = [];
        let routeChecks = [];
        let replayName = "CUSTOM_REPLAY";
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "custom",
                getDefaultMacroRecordAllowlist() {
                    return [replayName];
                },
                createReplayValidationSession() {
                    return {
                        validate(item) {
                            if (item.normalizedName !== replayName) {
                                return "Unexpected replay name";
                            }
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return {
                                sentCount: sent.length
                            };
                        },
                        prepareEnvelope(item, raw) {
                            raw.body.meta.preparedBy = "custom-pack";
                            let context = {
                                name: item.normalizedName
                            };
                            prepared.push(context);
                            return context;
                        },
                        async waitForEffect(item, beforeSnapshot, context) {
                            waited.push({
                                item: item.normalizedName,
                                beforeSnapshot: beforeSnapshot,
                                context: context
                            });
                        },
                        consume(item, context) {
                            consumed.push({
                                item: item.normalizedName,
                                context: context
                            });
                        }
                    };
                }
            }]
        });
        let bus = {
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(name) {
                        routeChecks.push(name);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: replayName,
            raw: createEnvelope(replayName, {
                id: "ctx-custom"
            })
        }];

        let preflight = createBusReplayPreflight(bus, records, {
            replayContributionRegistry: registry
        });
        let result = await replayBusRecords(bus, records, {
            replayContributionRegistry: registry
        });

        expect(preflight.ok).toBe(true);
        expect(routeChecks).toEqual([{
            name: replayName,
            family: "domain",
            meta: {
                id: "ctx-custom"
            }
        }, {
            name: replayName,
            family: "domain",
            meta: {
                id: "ctx-custom"
            }
        }]);
        expect(result).toEqual({
            preflight: preflight,
            replayedCount: 1,
            replayedNames: [replayName],
            ok: true
        });
        expect(prepared).toEqual([{
            name: replayName
        }]);
        expect(waited).toEqual([{
            item: replayName,
            beforeSnapshot: {
                sentCount: 0
            },
            context: {
                name: replayName
            }
        }]);
        expect(consumed).toEqual([{
            item: replayName,
            context: {
                name: replayName
            }
        }]);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.meta.preparedBy).toBe("custom-pack");
    });

    it("uses the bus-scoped replay contribution registry when options do not override it", async () => {
        let replayName = "BUS_SCOPED_REPLAY";
        let sent = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "custom",
                getDefaultMacroRecordAllowlist() {
                    return [replayName];
                },
                createReplayValidationSession() {
                    return {
                        validate() {
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        prepareEnvelope(item, raw) {
                            raw.body.meta.fromBusRegistry = true;
                            return {
                                item: item.normalizedName
                            };
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute() {
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: replayName,
            raw: createEnvelope(replayName, {
                id: "ctx-bus"
            })
        }];

        let result = await replayBusRecords(bus, records);

        expect(result.ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.meta.fromBusRegistry).toBe(true);
    });

    it("replays platform-ui placement toggles through the platform policy pack", async () => {
        let sent = [];
        let routeChecks = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [PLATFORM_UI_REPLAY_POLICY_PACK]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    }
                };
            }
        };
        let raw = createPlatformUiJobMessage(INSTRUMENTS_TOGGLE_PLUGIN, {
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            },
            placementArea: "instruments"
        });
        let records = [{
            phase: "send",
            normalizedName: INSTRUMENTS_TOGGLE_PLUGIN,
            family: raw.body.family,
            room: raw.body.room,
            semanticKind: "semantic",
            transient: false,
            raw: raw
        }];

        let result = await replayBusRecords(bus, records);

        expect(result.ok).toBe(true);
        expect(result.replayedNames).toEqual([INSTRUMENTS_TOGGLE_PLUGIN]);
        expect(routeChecks).toEqual([raw.body]);
        expect(sent).toEqual([raw]);
    });

    it("skips platform-ui menu mutations through the platform policy pack", async () => {
        let sent = [];
        let routeChecks = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [PLATFORM_UI_REPLAY_POLICY_PACK]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    }
                };
            }
        };
        let raw = createPlatformUiJobMessage(CREATE_MENU_ITEMS, {
            menus: [{
                path: "Window/Debug"
            }]
        });
        let records = [{
            phase: "send",
            normalizedName: CREATE_MENU_ITEMS,
            family: raw.body.family,
            room: raw.body.room,
            semanticKind: "semantic",
            transient: false,
            raw: raw
        }];

        let result = await replayBusRecords(bus, records);

        expect(result.ok).toBe(false);
        expect(result.replayedCount).toBe(0);
        expect(sent).toEqual([]);
        expect(routeChecks).toEqual([]);
        expect(result.preflight.skipped).toEqual([expect.objectContaining({
            index: 0,
            normalizedName: CREATE_MENU_ITEMS,
            family: "platform-ui",
            room: "platform.ui.menu",
            reason: "not-allowlisted",
            filterDecision: expect.objectContaining({
                ok: false,
                reason: "name-not-allowed",
                positiveMatches: {
                    name: false,
                    family: false,
                    room: false
                }
            })
        })]);
    });

    it("lets replay policy packs contribute scoped remap rules", async () => {
        let sent = [];
        let routeChecks = [];
        let remapCalls = 0;
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "document-remap-pack",
                getDefaultMacroRecordAllowlist() {
                    return ["DOCUMENT_SAVE"];
                },
                getReplayRemapConfig(context) {
                    remapCalls += 1;
                    expect(context.options.allow).toEqual(["DOCUMENT_SAVE"]);
                    return {
                        instanceIds: {
                            "panel-recorded": "panel-pack"
                        },
                        rules: [{
                            id: "pack-document-target",
                            match: {
                                rooms: ["workspace.document"],
                                target: {
                                    pluginIds: ["DocumentEditor"]
                                }
                            },
                            contextIds: {
                                "ctx-recorded": "ctx-pack"
                            },
                            instanceIds: {
                                "editor-recorded": "editor-pack"
                            }
                        }]
                    };
                },
                createReplayValidationSession() {
                    return {
                        validate() {
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            raw: {
                head: "job",
                body: {
                    name: "DOCUMENT_SAVE",
                    family: "command",
                    room: "workspace.document",
                    meta: {
                        contextId: "ctx-recorded",
                        source: {
                            pluginId: "SavePanel",
                            instanceId: "panel-recorded"
                        },
                        target: {
                            pluginId: "DocumentEditor",
                            instanceId: "editor-recorded"
                        }
                    }
                }
            }
        }];

        let result = await replayBusRecords(bus, records, {
            allow: ["DOCUMENT_SAVE"],
            remap: {
                rules: [{
                    id: "option-document-target",
                    overrides: ["pack-document-target"],
                    match: {
                        rooms: ["workspace.document"],
                        target: {
                            pluginIds: ["DocumentEditor"]
                        }
                    },
                    contextIds: {
                        "ctx-recorded": "ctx-option"
                    },
                    instanceIds: {
                        "editor-recorded": "editor-option"
                    }
                }]
            }
        });

        expect(result.ok).toBe(true);
        expect(remapCalls).toBe(1);
        expect(routeChecks).toHaveLength(1);
        expect(sent).toEqual([expect.objectContaining({
            body: expect.objectContaining({
                meta: {
                    contextId: "ctx-option",
                    source: {
                        pluginId: "SavePanel",
                        instanceId: "panel-pack"
                    },
                    target: {
                        pluginId: "DocumentEditor",
                        instanceId: "editor-option"
                    }
                }
            })
        })]);
        expect(result.preflight.remapDiagnostics.rules).toEqual([
            expect.objectContaining({
                id: "pack-document-target",
                matchedCount: 1,
                appliedCount: 0
            }),
            expect.objectContaining({
                id: "option-document-target",
                matchedCount: 1,
                appliedCount: 2
            })
        ]);
        expect(result.preflight.remapDiagnostics.applications).toEqual([expect.objectContaining({
            matchedRuleIds: ["pack-document-target", "option-document-target"],
            applied: [
                expect.objectContaining({
                    from: "ctx-recorded",
                    to: "ctx-option",
                    ruleId: "option-document-target"
                }),
                expect.objectContaining({
                    from: "panel-recorded",
                    to: "panel-pack",
                    ruleId: null
                }),
                expect.objectContaining({
                    from: "editor-recorded",
                    to: "editor-option",
                    ruleId: "option-document-target"
                })
            ]
        })]);
        expect(result.preflight.remapDiagnostics.conflicts).toEqual([]);
        expect(result.preflight.remapDiagnostics.overrides).toEqual([
            expect.objectContaining({
                code: "overridden-remap-rule",
                from: "ctx-recorded",
                previous: {
                    to: "ctx-pack",
                    ruleId: "pack-document-target"
                },
                next: {
                    to: "ctx-option",
                    ruleId: "option-document-target"
                }
            }),
            expect.objectContaining({
                code: "overridden-remap-rule",
                from: "editor-recorded",
                previous: {
                    to: "editor-pack",
                    ruleId: "pack-document-target"
                },
                next: {
                    to: "editor-option",
                    ruleId: "option-document-target"
                }
            })
        ]);
        expect(result.preflight.remapDiagnostics.unusedMappings).toEqual([]);
        expect(result.preflight.summary.remap.overrideCount).toBe(2);
    });

    it("uses bus-scoped replay config defaults and lets explicit options override them", async () => {
        let sent = [];
        let routeChecks = [];
        let validated = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "custom",
                getDefaultMacroRecordAllowlist() {
                    return ["IGNORED_DEFAULT"];
                },
                createReplayValidationSession() {
                    return {
                        validate(item) {
                            validated.push({
                                causality: item.causality,
                                causalityKey: item.causalityKey
                            });
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        prepareEnvelope(item, raw) {
                            raw.body.meta.replayedName = item.normalizedName;
                            return null;
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getReplayConfig() {
                return {
                    allow: ["BUS_ALLOWED"],
                    delayMs: 7
                };
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(name) {
                        routeChecks.push(name);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "BUS_ALLOWED",
            raw: createEnvelope("BUS_ALLOWED", {
                id: "ctx-bus-allow",
                messageId: "msg-replay-1",
                source: {
                    pluginId: "ReplaySource",
                    instanceId: "replaySource"
                },
                target: {
                    pluginId: "ReplayTarget",
                    instanceId: "replayTarget"
                },
                correlationId: "corr-replay-1",
                causationId: "record-1"
            })
        }];

        let preflight = createBusReplayPreflight(bus, records);
        let result = await replayBusRecords(bus, records, {
            delayMs: 0
        });

        expect(preflight.ok).toBe(true);
        expect(routeChecks).toEqual([{
            name: "BUS_ALLOWED",
            family: "domain",
            meta: expect.objectContaining({
                id: "ctx-bus-allow"
            })
        }, {
            name: "BUS_ALLOWED",
            family: "domain",
            meta: expect.objectContaining({
                id: "ctx-bus-allow"
            })
        }]);
        expect(result.ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.meta.replayedName).toBe("BUS_ALLOWED");
        expect(validated[0].causality).toEqual({
            source: {
                instanceId: "replaySource",
                pluginId: "ReplaySource"
            },
            target: {
                instanceId: "replayTarget",
                pluginId: "ReplayTarget"
            },
            messageId: "msg-replay-1",
            correlationId: "corr-replay-1",
            causationId: "record-1"
        });
        expect(typeof validated[0].causalityKey).toBe("string");
    });

    it("uses replay policy pack filters as defaults", async () => {
        let sent = [];
        let routeChecks = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "document",
                getReplayPolicyConfig() {
                    return {
                        allow: ["DOCUMENT_SAVE"],
                        allowFamilies: ["command"],
                        allowRooms: ["workspace.document"]
                    };
                },
                createReplayValidationSession() {
                    return {
                        validate() {
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        prepareEnvelope() {
                            return null;
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            raw: {
                head: "job",
                body: {
                    name: "DOCUMENT_SAVE",
                    family: "command",
                    room: "workspace.document.selection",
                    meta: {}
                }
            }
        }, {
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            raw: {
                head: "job",
                body: {
                    name: "DOCUMENT_SAVE",
                    family: "command",
                    room: "workspace.other",
                    meta: {}
                }
            }
        }];

        let result = await replayBusRecords(bus, records);

        expect(result.ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.room).toBe("workspace.document.selection");
        expect(routeChecks).toHaveLength(1);
        expect(result.preflight.skipped).toEqual([expect.objectContaining({
            index: 1,
            reason: "not-allowlisted",
            filterDecision: expect.objectContaining({
                reason: "room-not-allowed",
                roomMatches: {
                    allow: null,
                    exclude: null
                }
            })
        })]);
        expect(result.preflight.filterSummary).toEqual({
            totalCount: 2,
            replayableCount: 1,
            skippedCount: 1,
            skippedReasons: [{
                reason: "not-allowlisted",
                count: 1
            }],
            filterDecisionCount: 2,
            allowedByFilterCount: 1,
            blockedByFilterCount: 1,
            filterReasons: [{
                reason: "room-not-allowed",
                count: 1
            }],
            roomMatches: {
                allow: {
                    count: 1,
                    rules: [{
                        rule: "workspace.document",
                        count: 1
                    }]
                },
                exclude: {
                    count: 0,
                    rules: []
                }
            }
        });
    });

    it("skips transient records before replay filters unless explicitly included", async () => {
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
                return {
                    assertRoute() {
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "TAB_HOVER",
            family: "command",
            raw: {
                head: "job",
                body: {
                    name: "TAB_HOVER",
                    family: "command",
                    semantic: "transient",
                    transient: true,
                    meta: {}
                }
            }
        }];

        let blocked = await replayBusRecords(bus, records, {
            allow: ["TAB_HOVER"]
        });

        expect(blocked.ok).toBe(false);
        expect(blocked.replayedCount).toBe(0);
        expect(blocked.preflight.skipped).toEqual([expect.objectContaining({
            index: 0,
            reason: "transient-message",
            semanticDecision: {
                ok: false,
                reason: "transient-message",
                semanticKind: "transient",
                transient: true,
                includeTransient: false
            }
        })]);
        expect(sent).toEqual([]);

        let included = await replayBusRecords(bus, records, {
            allow: ["TAB_HOVER"],
            includeTransient: true
        });

        expect(included.ok).toBe(true);
        expect(included.replayedCount).toBe(1);
        expect(sent).toEqual([expect.objectContaining({
            body: expect.objectContaining({
                name: "TAB_HOVER",
                transient: true
            })
        })]);
    });

    it("lets explicit replay options override the bus-scoped allowlist", async () => {
        let sent = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "custom",
                getDefaultMacroRecordAllowlist() {
                    return ["IGNORED_DEFAULT"];
                },
                createReplayValidationSession() {
                    return {
                        validate() {
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        prepareEnvelope(item, raw) {
                            raw.body.meta.replayedName = item.normalizedName;
                            return null;
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getReplayConfig() {
                return {
                    allow: ["BUS_ONLY"]
                };
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute() {
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "EXPLICIT_ONLY",
            raw: createEnvelope("EXPLICIT_ONLY", {
                id: "ctx-explicit"
            })
        }];

        let result = await replayBusRecords(bus, records, {
            allow: ["EXPLICIT_ONLY"]
        });

        expect(result.ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.meta.replayedName).toBe("EXPLICIT_ONLY");
    });

    it("treats allowRooms as hierarchical room branches during replay filtering", async () => {
        let sent = [];
        let bus = {
            getReplayConfig() {
                return {
                    allow: ["ROOM_BRANCH_REPLAY"],
                    allowFamilies: ["command"],
                    allowRooms: ["workspace"],
                    excludeNames: [],
                    excludeFamilies: [],
                    excludeRooms: [],
                    delayMs: 0
                };
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute() {
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "ROOM_BRANCH_REPLAY",
            raw: {
                head: "job",
                body: {
                    name: "ROOM_BRANCH_REPLAY",
                    family: "command",
                    room: "workspace.document.selection",
                    meta: {
                        id: "ctx-room"
                    }
                }
            }
        }];

        let result = await replayBusRecords(bus, records);

        expect(result.ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.room).toBe("workspace.document.selection");
        expect(result.preflight.filterSummary).toMatchObject({
            totalCount: 1,
            replayableCount: 1,
            skippedCount: 0,
            filterDecisionCount: 1,
            allowedByFilterCount: 1,
            blockedByFilterCount: 0,
            roomMatches: {
                allow: {
                    count: 1,
                    rules: [{
                        rule: "workspace",
                        count: 1
                    }]
                }
            }
        });
    });

    it("applies context and instance id remap before route validation and send", async () => {
        let routeChecks = [];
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
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            raw: {
                head: "job",
                body: {
                    name: "DOCUMENT_SAVE",
                    family: "command",
                    room: "workspace.document",
                    meta: {
                        contextId: "ctx-recorded",
                        source: {
                            pluginId: "SavePanel",
                            instanceId: "save-panel-recorded"
                        },
                        target: {
                            pluginId: "DocumentEditor",
                            instanceId: "editor-recorded"
                        }
                    }
                }
            }
        }];

        let result = await replayBusRecords(bus, records, {
            allow: ["DOCUMENT_SAVE"],
            remap: {
                instanceIds: {
                    "save-panel-recorded": "save-panel-live"
                },
                rules: [{
                    id: "document-editor-target",
                    match: {
                        rooms: ["workspace.document"],
                        target: {
                            pluginIds: ["DocumentEditor"]
                        }
                    },
                    contextIds: {
                        "ctx-recorded": "ctx-live"
                    },
                    instanceIds: {
                        "editor-recorded": "editor-live"
                    }
                }]
            }
        });

        expect(result.ok).toBe(true);
        expect(routeChecks).toEqual([expect.objectContaining({
            name: "DOCUMENT_SAVE",
            meta: {
                contextId: "ctx-live",
                source: {
                    pluginId: "SavePanel",
                    instanceId: "save-panel-live"
                },
                target: {
                    pluginId: "DocumentEditor",
                    instanceId: "editor-live"
                }
            },
            family: "command",
            room: "workspace.document"
        })]);
        expect(sent).toEqual([expect.objectContaining({
            body: expect.objectContaining({
                meta: {
                    contextId: "ctx-live",
                    source: {
                        pluginId: "SavePanel",
                        instanceId: "save-panel-live"
                    },
                    target: {
                        pluginId: "DocumentEditor",
                        instanceId: "editor-live"
                    }
                }
            })
        })]);
        expect(result.preflight.remapDiagnostics).toEqual(expect.objectContaining({
            active: true,
            unusedMappings: [],
            unusedRules: [],
            warnings: []
        }));
        expect(result.preflight.remapDiagnostics.rules).toEqual([expect.objectContaining({
            id: "document-editor-target",
            matchedCount: 1,
            appliedCount: 2
        })]);
        expect(result.preflight.remapDiagnostics.applications).toEqual([expect.objectContaining({
            index: 0,
            matchedRuleIds: ["document-editor-target"],
            matchedRules: [{
                id: "document-editor-target",
                roomMatch: "workspace.document"
            }],
            applied: [
                expect.objectContaining({
                    kind: "contextId",
                    from: "ctx-recorded",
                    to: "ctx-live",
                    source: "rule",
                    ruleId: "document-editor-target"
                }),
                expect.objectContaining({
                    kind: "instanceId",
                    from: "save-panel-recorded",
                    to: "save-panel-live",
                    source: "global",
                    ruleId: null
                }),
                expect.objectContaining({
                    kind: "instanceId",
                    from: "editor-recorded",
                    to: "editor-live",
                    source: "rule",
                    ruleId: "document-editor-target"
                })
            ]
        })]);
        expect(result.preflight.summary.remap).toMatchObject({
            active: true,
            ruleCount: 1,
            matchedRuleCount: 1,
            appliedRuleCount: 1,
            applicationCount: 1,
            roomMatches: {
                count: 1,
                rules: [{
                    rule: "workspace.document",
                    count: 1
                }]
            }
        });
    });

    it("blocks replay when matched remap rules conflict without explicit override", async () => {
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
                return {
                    assertRoute() {
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document.selection",
            raw: {
                head: "job",
                body: {
                    name: "DOCUMENT_SAVE",
                    family: "command",
                    room: "workspace.document.selection",
                    meta: {
                        contextId: "ctx-recorded"
                    }
                }
            }
        }];

        let blocked = await replayBusRecords(bus, records, {
            allow: ["DOCUMENT_SAVE"],
            remap: {
                rules: [{
                    id: "document-default",
                    match: {
                        rooms: ["workspace.document"]
                    },
                    contextIds: {
                        "ctx-recorded": "ctx-default"
                    }
                }, {
                    id: "document-option",
                    match: {
                        rooms: ["workspace.document"]
                    },
                    contextIds: {
                        "ctx-recorded": "ctx-option"
                    }
                }]
            }
        });

        expect(blocked.ok).toBe(false);
        expect(sent).toEqual([]);
        expect(blocked.preflight.remapPolicyErrors).toEqual([expect.objectContaining({
            code: "conflicting-remap-rule",
            kind: "contextId",
            from: "ctx-recorded",
            previous: {
                to: "ctx-default",
                ruleId: "document-default"
            },
            next: {
                to: "ctx-option",
                ruleId: "document-option"
            }
        })]);
        expect(blocked.preflight.summary).toMatchObject({
            ok: false,
            status: "blocked",
            remapPolicyErrorCount: 1,
            blockingReasons: expect.arrayContaining([{
                reason: "remap-policy-error",
                count: 1
            }]),
            remap: {
                conflictCount: 1,
                conflictReasons: [{
                    reason: "conflicting-remap-rule",
                    count: 1
                }]
            }
        });

        let allowed = await replayBusRecords(bus, records, {
            allow: ["DOCUMENT_SAVE"],
            remap: {
                rules: [{
                    id: "document-default",
                    match: {
                        rooms: ["workspace.document"]
                    },
                    contextIds: {
                        "ctx-recorded": "ctx-default"
                    }
                }, {
                    id: "document-option",
                    overrides: ["document-default"],
                    match: {
                        rooms: ["workspace.document"]
                    },
                    contextIds: {
                        "ctx-recorded": "ctx-option"
                    }
                }]
            }
        });

        expect(allowed.ok).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0].body.meta.contextId).toBe("ctx-option");
        expect(allowed.preflight.remapPolicyErrors).toEqual([]);
        expect(allowed.preflight.summary.remap.conflictCount).toBe(0);
        expect(allowed.preflight.summary.remap.overrideCount).toBe(1);
    });

    it("reports causality warnings without blocking replay preflight", () => {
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
                    }
                };
            }
        };
        let raw = {
            head: "job",
            body: {
                name: "LOOP_PROBE",
                family: "command",
                room: "workspace.loop",
                meta: {
                    messageId: "msg-loop",
                    correlationId: "corr-loop",
                    causationId: "msg-loop",
                    source: {
                        pluginId: "LoopSource",
                        instanceId: "loopSource"
                    },
                    target: {
                        pluginId: "LoopTarget",
                        instanceId: "loopTarget"
                    }
                }
            }
        };
        let orphanCause = {
            head: "job",
            body: {
                name: "LOOP_PROBE",
                family: "command",
                room: "workspace.loop",
                meta: {
                    messageId: "msg-orphan",
                    causationId: "msg-parent",
                    source: {
                        pluginId: "LoopSource",
                        instanceId: "loopSource"
                    }
                }
            }
        };

        let preflight = createBusReplayPreflight(bus, [{
            phase: "send",
            normalizedName: "LOOP_PROBE",
            raw: raw
        }, {
            phase: "send",
            normalizedName: "LOOP_PROBE",
            raw: raw
        }, {
            phase: "send",
            normalizedName: "LOOP_PROBE",
            raw: orphanCause
        }], {
            allow: ["LOOP_PROBE"]
        });

        expect(preflight.ok).toBe(true);
        expect(preflight.causalityWarnings).toEqual([
            expect.objectContaining({
                code: "self-causation",
                index: 0,
                normalizedName: "LOOP_PROBE"
            }),
            expect.objectContaining({
                code: "self-causation",
                index: 1,
                normalizedName: "LOOP_PROBE"
            }),
            expect.objectContaining({
                code: "repeated-message-id",
                index: 1,
                firstIndex: 0,
                normalizedName: "LOOP_PROBE"
            }),
            expect.objectContaining({
                code: "repeated-causality-key",
                index: 1,
                firstIndex: 0,
                normalizedName: "LOOP_PROBE"
            }),
            expect.objectContaining({
                code: "causation-without-correlation",
                index: 2,
                normalizedName: "LOOP_PROBE"
            })
        ]);
    });

    it("blocks configured replay-only causality warnings before replay", async () => {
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
                return {
                    assertRoute() {
                    }
                };
            },
            getCausalityPolicy() {
                return {
                    maxRepeatedSignaturePerCorrelation: 10,
                    blockReplayWarnings: ["causation-without-correlation"]
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "CHAIN_CHILD",
            raw: {
                head: "job",
                body: {
                    name: "CHAIN_CHILD",
                    family: "command",
                    room: "workspace.chain",
                    meta: {
                        messageId: "msg-child",
                        causationId: "msg-parent"
                    }
                }
            }
        }];

        let preflight = createBusReplayPreflight(bus, records, {
            allow: ["CHAIN_CHILD"]
        });
        let result = await replayBusRecords(bus, records, {
            allow: ["CHAIN_CHILD"]
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.causalityWarnings).toEqual([
            expect.objectContaining({
                code: "causation-without-correlation",
                index: 0,
                normalizedName: "CHAIN_CHILD"
            })
        ]);
        expect(preflight.causalityPolicyErrors).toEqual([
            expect.objectContaining({
                index: 0,
                normalizedName: "CHAIN_CHILD",
                reason: "causality-replay-warning",
                correlationId: null,
                warningCode: "causation-without-correlation",
                blockedReplayWarnings: [
                    expect.objectContaining({
                        code: "causation-without-correlation",
                        index: 0,
                        normalizedName: "CHAIN_CHILD"
                    })
                ],
                blockedReplayWarningSummary: {
                    count: 1,
                    reasons: [{
                        reason: "causation-without-correlation",
                        count: 1
                    }],
                    indexes: [0],
                    correlationIds: [],
                    messageIds: ["msg-child"],
                    causationIds: ["msg-parent"],
                    cycleMessageIds: []
                },
                decision: expect.objectContaining({
                    reason: "causality-replay-warning",
                    warningCode: "causation-without-correlation"
                })
            })
        ]);
        expect(preflight.summary.causality).toMatchObject({
            policyErrorReasons: [{
                reason: "causality-replay-warning",
                count: 1
            }],
            policyErrorReplayWarnings: {
                count: 1,
                reasons: [{
                    reason: "causation-without-correlation",
                    count: 1
                }],
                indexes: [0],
                correlationIds: [],
                messageIds: ["msg-child"],
                causationIds: ["msg-parent"],
                cycleMessageIds: []
            },
            policySources: {
                runtime: true,
                policyPack: false,
                explicit: false,
                blockReplayWarnings: ["causation-without-correlation"]
            }
        });
        expect(result).toEqual({
            preflight: preflight,
            replayedCount: 0,
            replayedNames: [],
            ok: false
        });
        expect(sent).toEqual([]);
    });

    it("reports multi-message causality cycles without blocking replay preflight", () => {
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
                    }
                };
            }
        };

        let preflight = createBusReplayPreflight(bus, [{
            phase: "send",
            normalizedName: "LOOP_A",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_A",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-a",
                        correlationId: "corr-loop",
                        causationId: "msg-b"
                    }
                }
            }
        }, {
            phase: "send",
            normalizedName: "LOOP_B",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_B",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-b",
                        correlationId: "corr-loop",
                        causationId: "msg-a"
                    }
                }
            }
        }], {
            allow: ["LOOP_A", "LOOP_B"]
        });

        expect(preflight.ok).toBe(true);
        expect(preflight.causalityWarnings).toEqual([
            expect.objectContaining({
                code: "causality-cycle",
                index: 0,
                normalizedName: "LOOP_A",
                cycleMessageIds: ["msg-a", "msg-b"],
                cycleIndexes: [0, 1]
            })
        ]);
        expect(preflight.traceDiagnostics.summary).toMatchObject({
            totalRecords: 2,
            traced: 2,
            chainCount: 1,
            cycleCount: 1
        });
        expect(preflight.summary.causality).toMatchObject({
            warningCount: 1,
            warningGroups: [{
                reason: "causality-cycle",
                count: 1,
                indexes: [0],
                normalizedNames: ["LOOP_A"],
                correlationIds: ["corr-loop"],
                messageIds: ["msg-a", "msg-b"],
                causationIds: ["msg-b"]
            }],
            policyErrorCount: 0,
            trace: {
                totalRecords: 2,
                traced: 2,
                chainCount: 1,
                cycleCount: 1
            }
        });
    });

    it("blocks replay preflight when causality policy promotes graph warnings", async () => {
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
                return {
                    assertRoute() {
                    }
                };
            },
            getCausalityPolicy() {
                return {
                    maxRepeatedSignaturePerCorrelation: 10,
                    blockGraphWarnings: ["causality-cycle"]
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "LOOP_A",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_A",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-a",
                        correlationId: "corr-loop",
                        causationId: "msg-b"
                    }
                }
            }
        }, {
            phase: "send",
            normalizedName: "LOOP_B",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_B",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-b",
                        correlationId: "corr-loop",
                        causationId: "msg-a"
                    }
                }
            }
        }];

        let preflight = createBusReplayPreflight(bus, records, {
            allow: ["LOOP_A", "LOOP_B"]
        });
        let result = await replayBusRecords(bus, records, {
            allow: ["LOOP_A", "LOOP_B"]
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.causalityWarnings).toEqual([
            expect.objectContaining({
                code: "causality-cycle",
                index: 0
            })
        ]);
        expect(preflight.causalityPolicyErrors).toEqual([
            expect.objectContaining({
                index: 1,
                normalizedName: "LOOP_B",
                reason: "causality-graph-warning",
                correlationId: "corr-loop",
                blockedGraphWarnings: [
                    expect.objectContaining({
                        code: "causality-cycle",
                        cycleMessageIds: ["msg-a", "msg-b"]
                    })
                ],
                blockedGraphWarningSummary: {
                    count: 1,
                    reasons: [{
                        reason: "causality-cycle",
                        count: 1
                    }],
                    indexes: [0],
                    messageIds: ["msg-a"],
                    causationIds: [],
                    cycleMessageIds: ["msg-a", "msg-b"]
                },
                decision: expect.objectContaining({
                    reason: "causality-graph-warning",
                    blockedGraphWarningSummary: {
                        count: 1,
                        reasons: [{
                            reason: "causality-cycle",
                            count: 1
                        }],
                        indexes: [0],
                        messageIds: ["msg-a"],
                        causationIds: [],
                        cycleMessageIds: ["msg-a", "msg-b"]
                    }
                })
            })
        ]);
        expect(preflight.summary).toMatchObject({
            ok: false,
            blockingReasons: [{
                reason: "causality-policy-error",
                count: 1
            }],
            causality: {
                policyErrorCount: 1,
                policyErrorReasons: [{
                    reason: "causality-graph-warning",
                    count: 1
                }],
                policyErrorGraphWarnings: {
                    count: 1,
                    reasons: [{
                        reason: "causality-cycle",
                        count: 1
                    }],
                    indexes: [0],
                    correlationIds: ["corr-loop"],
                    messageIds: ["msg-a"],
                    causationIds: [],
                    cycleMessageIds: ["msg-a", "msg-b"]
                }
            }
        });
        expect(result).toEqual({
            preflight: preflight,
            replayedCount: 0,
            replayedNames: [],
            ok: false
        });
        expect(sent).toEqual([]);
    });

    it("uses policy pack causality defaults and lets explicit replay options override them", async () => {
        let sent = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "loop-policy",
                getReplayPolicyConfig() {
                    return {
                        allow: ["LOOP_A", "LOOP_B"],
                        causalityPolicy: {
                            blockGraphWarnings: ["causality-cycle"]
                        }
                    };
                },
                createReplayValidationSession() {
                    return {
                        validate() {
                            return null;
                        },
                        consume() {
                        }
                    };
                },
                createReplayRuntimeSession() {
                    return {
                        snapshot() {
                            return null;
                        },
                        async waitForEffect() {
                        },
                        consume() {
                        }
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getCausalityPolicy() {
                return {
                    maxRepeatedSignaturePerCorrelation: 10
                };
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute() {
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "LOOP_A",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_A",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-a",
                        correlationId: "corr-loop",
                        causationId: "msg-b"
                    }
                }
            }
        }, {
            phase: "send",
            normalizedName: "LOOP_B",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_B",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-b",
                        correlationId: "corr-loop",
                        causationId: "msg-a"
                    }
                }
            }
        }];

        let blocked = createBusReplayPreflight(bus, records);

        expect(blocked.ok).toBe(false);
        expect(blocked.causalityPolicyErrors).toEqual([expect.objectContaining({
            reason: "causality-graph-warning",
            policySources: {
                runtime: true,
                policyPack: true,
                explicit: false
            }
        })]);
        expect(blocked.summary.causality.policySources).toEqual({
            runtime: true,
            policyPack: true,
            explicit: false,
            blockGraphWarnings: ["causality-cycle"]
        });

        let allowed = await replayBusRecords(bus, records, {
            causalityPolicy: {
                blockGraphWarnings: []
            }
        });

        expect(allowed.ok).toBe(true);
        expect(allowed.preflight.summary.causality.policySources).toEqual({
            runtime: true,
            policyPack: true,
            explicit: true,
            blockGraphWarnings: []
        });
        expect(sent.map((raw) => raw.body.name)).toEqual(["LOOP_A", "LOOP_B"]);
    });

    it("blocks replay preflight when the plan violates runtime causality policy", async () => {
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
                return {
                    assertRoute() {
                    }
                };
            },
            getCausalityPolicy() {
                return {
                    maxRepeatedSignaturePerCorrelation: 1
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "LOOP_PROBE",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_PROBE",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-a",
                        correlationId: "corr-loop",
                        source: {
                            pluginId: "LoopSource",
                            instanceId: "loopSource"
                        },
                        target: {
                            pluginId: "LoopTarget",
                            instanceId: "loopTarget"
                        }
                    }
                }
            }
        }, {
            phase: "send",
            normalizedName: "LOOP_PROBE",
            raw: {
                head: "job",
                body: {
                    name: "LOOP_PROBE",
                    family: "command",
                    room: "workspace.loop",
                    meta: {
                        messageId: "msg-b",
                        correlationId: "corr-loop",
                        source: {
                            pluginId: "LoopSource",
                            instanceId: "loopSource"
                        },
                        target: {
                            pluginId: "LoopTarget",
                            instanceId: "loopTarget"
                        }
                    }
                }
            }
        }];

        let preflight = createBusReplayPreflight(bus, records, {
            allow: ["LOOP_PROBE"]
        });
        let result = await replayBusRecords(bus, records, {
            allow: ["LOOP_PROBE"]
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.causalityPolicyErrors).toEqual([
            expect.objectContaining({
                index: 1,
                normalizedName: "LOOP_PROBE",
                correlationId: "corr-loop",
                reason: "causality-signature-repeat-limit",
                count: 2,
                limit: 1,
                remaining: 0,
                overLimit: true,
                overLimitBy: 1,
                decision: expect.objectContaining({
                    correlationId: "corr-loop",
                    signatureDescriptor: {
                        name: "LOOP_PROBE",
                        family: "command",
                        room: "workspace.loop",
                        source: {
                            pluginId: "LoopSource",
                            instanceId: "loopSource"
                        },
                        target: {
                            pluginId: "LoopTarget",
                            instanceId: "loopTarget"
                        }
                    },
                    count: 2,
                    limit: 1
                })
            })
        ]);
        expect(preflight.summary.causality).toMatchObject({
            warningCount: 0,
            policyErrorCount: 1,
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
                signatureDescriptor: {
                    name: "LOOP_PROBE",
                    family: "command",
                    room: "workspace.loop",
                    source: {
                        pluginId: "LoopSource",
                        instanceId: "loopSource"
                    },
                    target: {
                        pluginId: "LoopTarget",
                        instanceId: "loopTarget"
                    }
                },
                count: 1,
                indexes: [1],
                correlationIds: ["corr-loop"],
                limit: 1,
                observedCount: 2,
                remaining: 0,
                overLimit: true,
                overLimitBy: 1
            }],
            trace: {
                totalRecords: 2,
                traced: 2,
                chainCount: 1,
                repeatedSignatureCount: 1
            }
        });
        expect(result).toEqual({
            preflight: preflight,
            replayedCount: 0,
            replayedNames: [],
            ok: false
        });
        expect(sent).toEqual([]);
    });

    it("does not replay workspace messages without an explicit replay registry or allowlist", async () => {
        let routeChecks = [];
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
                return {
                    assertRoute(name) {
                        routeChecks.push(name);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "WORKSPACE_OPEN_CONTEXT",
            raw: createEnvelope("WORKSPACE_OPEN_CONTEXT", {
                id: "ctx-no-overlay"
            })
        }];

        let preflight = createBusReplayPreflight(bus, records);
        let result = await replayBusRecords(bus, records);

        expect(preflight.ok).toBe(false);
        expect(preflight.replayableCount).toBe(0);
        expect(preflight.skipped).toEqual([{
            index: 0,
            reason: "not-allowlisted",
            normalizedName: "WORKSPACE_OPEN_CONTEXT",
            family: "domain",
            filterDecision: {
                ok: false,
                reason: "missing-positive-filter-match",
                positiveMatches: {
                    name: false,
                    family: false,
                    room: false
                }
            }
        }]);
        expect(preflight.filterSummary).toEqual({
            totalCount: 1,
            replayableCount: 0,
            skippedCount: 1,
            skippedReasons: [{
                reason: "not-allowlisted",
                count: 1
            }],
            filterDecisionCount: 1,
            allowedByFilterCount: 0,
            blockedByFilterCount: 1,
            filterReasons: [{
                reason: "missing-positive-filter-match",
                count: 1
            }],
            roomMatches: {
                allow: {
                    count: 0,
                    rules: []
                },
                exclude: {
                    count: 0,
                    rules: []
                }
            }
        });
        expect(result.ok).toBe(false);
        expect(routeChecks).toEqual([]);
        expect(sent).toEqual([]);
    });

    it("replays workspace recorder aliases through the workspace policy pack", async () => {
        let sent = [];
        let routeChecks = [];
        let viewUpdates = [];
        let contexts = [];
        let activeContextId = null;
        let nextContextIndex = 0;
        let workspaceHost = {
            getActiveContextId() {
                return activeContextId;
            },
            getContextDescriptors() {
                return contexts.map((context) => ({
                    contextId: context.contextId,
                    contextData: {
                        activeViewId: context.activeViewId
                    }
                }));
            },
            hasContext(contextId) {
                return contexts.some((context) => context.contextId === contextId);
            }
        };
        let bus = {
            getReplayContributionRegistry() {
                return createWorkspaceReplayContributionRegistry();
            },
            getCapabilityResolver() {
                return {
                    resolve(name, options) {
                        if (name !== "workspace-host" || options == null || options.scope !== "global") {
                            return null;
                        }

                        return {
                            capability: {
                                name: "workspace-host",
                                scope: "global"
                            },
                            ready: true,
                            api: workspaceHost
                        };
                    }
                };
            },
            getSender() {
                return {
                    sendMessage(raw) {
                        sent.push(raw);
                        if (raw.body.name === WORKSPACE_OPEN_CONTEXT) {
                            nextContextIndex += 1;
                            activeContextId = "ctx-live-" + nextContextIndex;
                            contexts.push({
                                contextId: activeContextId,
                                activeViewId: null
                            });
                        }
                        if (raw.body.name === WORKSPACE_SELECT_CONTEXT) {
                            activeContextId = raw.body.meta.contextId;
                        }
                        if (raw.body.name === WORKSPACE_SET_ACTIVE_VIEW) {
                            let context = contexts.find((entry) => entry.contextId === raw.body.meta.contextId);
                            if (context != null) {
                                context.activeViewId = raw.body.meta.viewId;
                                viewUpdates.push({
                                    contextId: raw.body.meta.contextId,
                                    viewId: raw.body.meta.viewId
                                });
                            }
                        }
                        if (raw.body.name === WORKSPACE_CLOSE_CONTEXT) {
                            contexts = contexts.filter((context) => context.contextId !== raw.body.meta.contextId);
                            activeContextId = contexts.length > 0 ? contexts[contexts.length - 1].contextId : null;
                        }
                    }
                };
            },
            getMessageRouter() {
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: WORKSPACE_OPEN_CONTEXT,
            raw: createEnvelope(WORKSPACE_OPEN_CONTEXT, {
                contextAlias: "@open:1"
            })
        }, {
            phase: "send",
            normalizedName: WORKSPACE_SELECT_CONTEXT,
            raw: createEnvelope(WORKSPACE_SELECT_CONTEXT, {
                contextAlias: "@open:1",
                contextId: "ctx-recorded-1"
            })
        }, {
            phase: "send",
            normalizedName: WORKSPACE_SET_ACTIVE_VIEW,
            raw: createEnvelope(WORKSPACE_SET_ACTIVE_VIEW, {
                contextAlias: "@open:1",
                contextId: "ctx-recorded-1",
                viewId: "source"
            })
        }, {
            phase: "send",
            normalizedName: WORKSPACE_CLOSE_CONTEXT,
            raw: createEnvelope(WORKSPACE_CLOSE_CONTEXT, {
                contextAlias: "@open:1",
                contextId: "ctx-recorded-1"
            })
        }];

        let options = {
            allow: [
                WORKSPACE_OPEN_CONTEXT,
                WORKSPACE_SELECT_CONTEXT,
                WORKSPACE_SET_ACTIVE_VIEW,
                WORKSPACE_CLOSE_CONTEXT
            ]
        };
        let preflight = createBusReplayPreflight(bus, records, options);
        let result = await replayBusRecords(bus, records, options);

        expect(preflight.ok).toBe(true);
        expect(preflight.remapDiagnostics.active).toBe(false);
        expect(preflight.remapPolicyErrors).toEqual([]);
        expect(result.ok).toBe(true);
        expect(routeChecks).toHaveLength(8);
        expect(routeChecks.slice(0, 4)).toEqual([
            expect.objectContaining({
                name: WORKSPACE_OPEN_CONTEXT,
                meta: expect.objectContaining({
                    contextAlias: "@open:1"
                })
            }),
            expect.objectContaining({
                name: WORKSPACE_SELECT_CONTEXT,
                meta: expect.objectContaining({
                    contextAlias: "@open:1",
                    contextId: "ctx-recorded-1"
                })
            }),
            expect.objectContaining({
                name: WORKSPACE_SET_ACTIVE_VIEW,
                meta: expect.objectContaining({
                    contextAlias: "@open:1",
                    contextId: "ctx-recorded-1",
                    viewId: "source"
                })
            }),
            expect.objectContaining({
                name: WORKSPACE_CLOSE_CONTEXT,
                meta: expect.objectContaining({
                    contextAlias: "@open:1",
                    contextId: "ctx-recorded-1"
                })
            })
        ]);
        expect(sent).toHaveLength(4);
        expect(sent[1].body.meta).toEqual({
            contextAlias: "@open:1",
            contextId: "ctx-live-1"
        });
        expect(sent[2].body.meta).toEqual({
            contextAlias: "@open:1",
            contextId: "ctx-live-1",
            viewId: "source"
        });
        expect(sent[3].body.meta).toEqual({
            contextAlias: "@open:1",
            contextId: "ctx-live-1"
        });
        expect(viewUpdates).toEqual([{
            contextId: "ctx-live-1",
            viewId: "source"
        }]);
        expect(activeContextId).toBe(null);
        expect(contexts).toEqual([]);
    });

    it("uses family and room filters and validates routes against the full message descriptor", async () => {
        let routeChecks = [];
        let diagnosticChecks = [];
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
                return {
                    assertRoute(message) {
                        routeChecks.push(message);
                    },
                    getRouteDiagnostics(message) {
                        diagnosticChecks.push(message);
                        return {
                            name: message.name,
                            family: message.family,
                            room: message.room,
                            policy: "owner",
                            allowFallback: false,
                            routeFound: true,
                            routeType: "owner",
                            selected: {
                                family: message.family,
                                familyKey: message.family,
                                room: message.room,
                                roomKey: message.room,
                                routeType: "owner",
                                fallback: false
                            },
                            attempts: [{
                                familyKey: message.family,
                                roomKey: message.room
                            }],
                            owner: {
                                pluginId: "DocumentEditor",
                                instanceId: "mainEditor"
                            },
                            delivery: null
                        };
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            raw: createEnvelope("DOCUMENT_SAVE", {
                id: "ctx-save"
            })
        }];

        let result = await replayBusRecords(bus, records, {
            allowFamilies: ["command"],
            allowRooms: ["workspace.document"],
            delayMs: 0
        });

        expect(result.ok).toBe(true);
        expect(routeChecks).toEqual([{
            name: "DOCUMENT_SAVE",
            meta: {
                id: "ctx-save"
            },
            family: "command",
            room: "workspace.document"
        }]);
        expect(sent[0].body).toEqual({
            name: "DOCUMENT_SAVE",
            meta: {
                id: "ctx-save"
            },
            family: "command",
            room: "workspace.document"
        });
        expect(diagnosticChecks).toEqual(routeChecks);
        expect(result.preflight.routeDiagnostics).toEqual([{
            index: 0,
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            routeDiagnosticsAvailable: true,
            route: expect.objectContaining({
                name: "DOCUMENT_SAVE",
                family: "command",
                room: "workspace.document",
                routeFound: true,
                routeType: "owner"
            }),
            routeSummary: expect.objectContaining({
                name: "DOCUMENT_SAVE",
                family: "command",
                room: "workspace.document",
                routeFound: true,
                routeType: "owner",
                recipientCount: 1,
                owner: {
                    pluginId: "DocumentEditor",
                    instanceId: "mainEditor"
                }
            })
        }]);
    });

    it("blocks replay preflight when owner target routing is ambiguous or missing", () => {
        let router = new BusRouter();
        let first = createReplayOwnerPlugin("SHOW_WIDGET", {
            pluginId: "WidgetHost",
            instanceId: "firstHost",
            room: "workspace.widgets"
        });
        let second = createReplayOwnerPlugin("SHOW_WIDGET", {
            pluginId: "WidgetHost",
            instanceId: "secondHost",
            room: "workspace.widgets"
        });
        router.registerPlugin(first);
        router.registerPlugin(second);

        let preflight = createBusReplayPreflight(createReplayBusWithRouter(router), [{
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets"
            })
        }, {
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets",
                meta: {
                    target: {
                        pluginId: "WidgetHost"
                    }
                }
            })
        }, {
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets",
                meta: {
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "missingHost"
                    }
                }
            })
        }], {
            allow: ["SHOW_WIDGET"]
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.missingHandlers).toEqual([{
            index: 0,
            normalizedName: "SHOW_WIDGET",
            error: "Message SHOW_WIDGET has multiple owner routes; provide meta.target.instanceId"
        }, {
            index: 1,
            normalizedName: "SHOW_WIDGET",
            error: "Message SHOW_WIDGET target pluginId WidgetHost is ambiguous; provide meta.target.instanceId"
        }, {
            index: 2,
            normalizedName: "SHOW_WIDGET",
            error: "Message SHOW_WIDGET has no owner route for meta.target"
        }]);
        expect(preflight.routeDiagnostics.map((entry) => entry.routeSummary)).toEqual([
            expect.objectContaining({
                routeFound: false,
                routeType: "owner",
                recipientCount: 0,
                ownerRouting: expect.objectContaining({
                    ownerCount: 2,
                    target: null,
                    targetResolved: false,
                    error: "Message SHOW_WIDGET has multiple owner routes; provide meta.target.instanceId"
                })
            }),
            expect.objectContaining({
                routeFound: false,
                routeType: "owner",
                recipientCount: 0,
                ownerRouting: expect.objectContaining({
                    ownerCount: 2,
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: null
                    },
                    targetResolved: false,
                    error: "Message SHOW_WIDGET target pluginId WidgetHost is ambiguous; provide meta.target.instanceId"
                })
            }),
            expect.objectContaining({
                routeFound: false,
                routeType: "owner",
                recipientCount: 0,
                ownerRouting: expect.objectContaining({
                    ownerCount: 2,
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "missingHost"
                    },
                    targetResolved: false,
                    error: "Message SHOW_WIDGET has no owner route for meta.target"
                })
            })
        ]);
        expect(preflight.summary).toMatchObject({
            ok: false,
            status: "blocked",
            missingHandlerCount: 3,
            route: {
                diagnosticCount: 3,
                routeFoundCount: 0,
                routeMissingCount: 3,
                ownerRouteCount: 3,
                ownerTargetResolvedCount: 0,
                ownerTargetUnresolvedCount: 3,
                ownerTargetErrors: [{
                    reason: "Message SHOW_WIDGET has multiple owner routes; provide meta.target.instanceId",
                    count: 1
                }, {
                    reason: "Message SHOW_WIDGET has no owner route for meta.target",
                    count: 1
                }, {
                    reason: "Message SHOW_WIDGET target pluginId WidgetHost is ambiguous; provide meta.target.instanceId",
                    count: 1
                }]
            }
        });
    });

    it("blocks replay preflight when owner target identity is top-level meta", () => {
        let router = new BusRouter();
        let owner = createReplayOwnerPlugin("SHOW_WIDGET", {
            pluginId: "WidgetHost",
            instanceId: "firstHost",
            room: "workspace.widgets"
        });
        router.registerPlugin(owner);

        let preflight = createBusReplayPreflight(createReplayBusWithRouter(router), [{
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets",
                meta: {
                    pluginId: "WidgetHost",
                    instanceId: "firstHost"
                }
            })
        }, {
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets",
                meta: {
                    pluginId: "WidgetHost",
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "firstHost"
                    }
                }
            })
        }, {
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets",
                meta: {
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "firstHost"
                    }
                }
            })
        }], {
            allow: ["SHOW_WIDGET"]
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.replayableCount).toBe(3);
        expect(preflight.missingHandlers).toEqual([{
            index: 0,
            normalizedName: "SHOW_WIDGET",
            error: "Bus message target identity must be declared in meta.target"
        }, {
            index: 1,
            normalizedName: "SHOW_WIDGET",
            error: "Bus message target identity must be declared in meta.target"
        }]);
        expect(preflight.routeDiagnostics).toEqual([
            expect.objectContaining({
                index: 0,
                routeDiagnosticsAvailable: false,
                routeDiagnosticsError: "Bus message target identity must be declared in meta.target",
                error: "Bus message target identity must be declared in meta.target",
                routeSummary: expect.objectContaining({
                    routeFound: false,
                    recipientCount: 0
                })
            }),
            expect.objectContaining({
                index: 1,
                routeDiagnosticsAvailable: false,
                routeDiagnosticsError: "Bus message target identity must be declared in meta.target",
                error: "Bus message target identity must be declared in meta.target",
                routeSummary: expect.objectContaining({
                    routeFound: false,
                    recipientCount: 0
                })
            }),
            expect.objectContaining({
                index: 2,
                routeDiagnosticsAvailable: true,
                routeSummary: expect.objectContaining({
                    routeFound: true,
                    routeType: "owner",
                    recipientCount: 1,
                    owner: {
                        pluginId: "WidgetHost",
                        instanceId: "firstHost"
                    }
                })
            })
        ]);
        expect(preflight.summary).toMatchObject({
            ok: false,
            status: "blocked",
            missingHandlerCount: 2,
            route: {
                diagnosticCount: 3,
                routeFoundCount: 1,
                routeMissingCount: 0,
                routeDiagnosticsErrorCount: 2
            }
        });
    });

    it("applies target instance remap before owner route preflight validation", () => {
        let router = new BusRouter();
        let first = createReplayOwnerPlugin("SHOW_WIDGET", {
            pluginId: "WidgetHost",
            instanceId: "firstHost",
            room: "workspace.widgets"
        });
        let second = createReplayOwnerPlugin("SHOW_WIDGET", {
            pluginId: "WidgetHost",
            instanceId: "secondHost",
            room: "workspace.widgets"
        });
        router.registerPlugin(first);
        router.registerPlugin(second);

        let preflight = createBusReplayPreflight(createReplayBusWithRouter(router), [{
            phase: "send",
            normalizedName: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            raw: createReplayCommandEnvelope("SHOW_WIDGET", {
                room: "workspace.widgets",
                meta: {
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "recordedSecondHost"
                    }
                }
            })
        }], {
            allow: ["SHOW_WIDGET"],
            remap: {
                instanceIds: {
                    recordedSecondHost: "secondHost"
                }
            }
        });

        expect(preflight.ok).toBe(true);
        expect(preflight.missingHandlers).toEqual([]);
        expect(preflight.routeDiagnostics).toEqual([expect.objectContaining({
            routeSummary: expect.objectContaining({
                routeFound: true,
                routeType: "owner",
                recipientCount: 1,
                owner: {
                    pluginId: "WidgetHost",
                    instanceId: "secondHost"
                },
                ownerRouting: expect.objectContaining({
                    ownerCount: 2,
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "secondHost"
                    },
                    targetResolved: true,
                    selectedOwner: {
                        pluginId: "WidgetHost",
                        instanceId: "secondHost"
                    }
                })
            })
        })]);
        expect(preflight.remapDiagnostics.applications).toEqual([expect.objectContaining({
            index: 0,
            applied: [expect.objectContaining({
                kind: "instanceId",
                path: "meta.target.instanceId",
                from: "recordedSecondHost",
                to: "secondHost"
            })]
        })]);
        expect(preflight.summary.route).toMatchObject({
            routeFoundCount: 1,
            routeMissingCount: 0,
            ownerRouteCount: 1,
            ownerTargetResolvedCount: 1,
            ownerTargetUnresolvedCount: 0,
            ownerTargetErrors: []
        });
    });

    it("includes route diagnostics for missing replay handlers without changing missing handler entries", () => {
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
                        throw new Error("No route for DOCUMENT_CLOSE");
                    },
                    getRouteDiagnostics(message) {
                        return {
                            name: message.name,
                            family: message.family,
                            room: message.room,
                            policy: "owner",
                            allowFallback: false,
                            routeFound: false,
                            routeType: null,
                            selected: null,
                            attempts: []
                        };
                    }
                };
            }
        };
        let records = [{
            phase: "send",
            normalizedName: "DOCUMENT_CLOSE",
            family: "command",
            room: "workspace.document",
            raw: createEnvelope("DOCUMENT_CLOSE", {
                id: "ctx-close"
            })
        }];

        let preflight = createBusReplayPreflight(bus, records, {
            allow: ["DOCUMENT_CLOSE"]
        });

        expect(preflight.ok).toBe(false);
        expect(preflight.missingHandlers).toEqual([{
            index: 0,
            normalizedName: "DOCUMENT_CLOSE",
            error: "No route for DOCUMENT_CLOSE"
        }]);
        expect(preflight.routeDiagnostics).toEqual([{
            index: 0,
            normalizedName: "DOCUMENT_CLOSE",
            family: "command",
            room: "workspace.document",
            error: "No route for DOCUMENT_CLOSE",
            routeDiagnosticsAvailable: true,
            route: expect.objectContaining({
                name: "DOCUMENT_CLOSE",
                family: "command",
                room: "workspace.document",
                routeFound: false
            }),
            routeSummary: expect.objectContaining({
                name: "DOCUMENT_CLOSE",
                family: "command",
                room: "workspace.document",
                routeFound: false,
                recipientCount: 0
            })
        }]);
    });

});
