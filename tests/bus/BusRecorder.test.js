import {afterEach, describe, expect, it} from "vitest";
import {
    BUS_RECORDER_MODES,
    createBusRecorderDecision,
    recordBusSend,
    syncBusDispatchState
} from "../../src/bus/BusRecorder.js";
import {createBusRecorderSummary} from "../../src/bus/BusRecorderDiagnostics.js";
import {createBusMessageCausalityKey} from "../../src/bus/BusMessageCausality.js";
import {createReplayContributionRegistry} from "../../src/bus/ReplayContributionRegistry.js";
import PLATFORM_UI_REPLAY_POLICY_PACK, {
    PLATFORM_UI_MACRO_RECORDABLE_FAMILIES
} from "../../src/bus/PlatformUiReplayPolicyPack.js";
import {
    CREATE_MENU_ITEMS,
    createPlatformUiJobMessage,
    PALETTES_TOGGLE_PLUGIN
} from "../../src/bus/PlatformUiMessageNames.js";
import WORKSPACE_REPLAY_PRESET, {
    createWorkspaceReplayContributionRegistry
} from "../../src/bus/WorkspaceReplayPreset.js";
import {
    OPEN_CONTEXT_ALIAS_PREFIX
} from "../../src/bus/WorkspaceReplayAliases.js";
import {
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

function getStoredLog(key) {
    return Array.isArray(globalThis[key]) ? globalThis[key] : [];
}

afterEach(() => {
    delete globalThis.__CH_BUS_RECORDER__;
    delete globalThis.__TEST_BUS_RECORDER_LOG__;
    delete globalThis.__TEST_BUS_RECORDER_CONTRIBUTIONS__;
    delete globalThis.__TEST_BUS_RECORDER_LOG_CUSTOM__;
    delete globalThis.__TEST_BUS_RECORDER_CONTRIBUTIONS_CUSTOM__;
});

describe("BusRecorder", () => {

    it("explains recorder policy decisions by mode and filters", () => {
        expect(createBusRecorderDecision({
            mode: BUS_RECORDER_MODES.TRACE_DOMAIN
        }, {
            normalizedName: "REGISTER_PLUGIN",
            channel: "bus",
            classCode: "A",
            className: "provisioning",
            frameworkOwned: true
        })).toEqual(expect.objectContaining({
            ok: false,
            reason: "non-domain-class",
            mode: BUS_RECORDER_MODES.TRACE_DOMAIN,
            channel: "bus",
            classCode: "A",
            className: "provisioning",
            frameworkOwned: true,
            familyDecision: null,
            filterDecision: null
        }));

        expect(createBusRecorderDecision({
            mode: BUS_RECORDER_MODES.MACRO_RECORD,
            allowFamilies: ["command"]
        }, {
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            channel: "bus",
            classCode: "G",
            className: "domain",
            frameworkOwned: false
        })).toEqual(expect.objectContaining({
            ok: true,
            reason: null,
            mode: BUS_RECORDER_MODES.MACRO_RECORD,
            channel: "bus",
            classCode: "G",
            className: "domain",
            frameworkOwned: false,
            familyDecision: {
                ok: true,
                reason: null,
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                profile: "semantic-commands",
                family: "command",
                recordableFamilies: ["command", "request", "domain"],
                source: "profile"
            },
            filterDecision: {
                ok: true,
                reason: null,
                positiveMatches: {
                    name: false,
                    family: true,
                    room: false
                }
            }
        }));
    });

    it("annotates macro records through explicit recorder config without global recorder state", () => {
        let customName = "CUSTOM_RECORD";
        let records = [];
        let config = {
            mode: BUS_RECORDER_MODES.MACRO_RECORD,
            logKey: "__TEST_BUS_RECORDER_LOG_CUSTOM__",
            contributionStateKey: "__TEST_BUS_RECORDER_CONTRIBUTIONS_CUSTOM__",
            onRecord(record) {
                records.push(record);
            }
        };
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "custom",
                getDefaultMacroRecordAllowlist() {
                    return [customName];
                },
                createRecorderSession() {
                    return {
                        annotateRecord(record) {
                            record.raw.body.meta.annotatedBy = "custom-pack";
                            record.payload.body.meta.annotatedBy = "custom-pack";
                        },
                        syncDispatchState() {
                        }
                    };
                }
            }]
        });
        config.replayContributionRegistry = registry;

        recordBusSend(createEnvelope(customName, {
            id: "custom-1"
        }), {
            config: config
        });

        expect(getStoredLog("__TEST_BUS_RECORDER_LOG_CUSTOM__")).toEqual([]);
        expect(records).toEqual([expect.objectContaining({
            normalizedName: customName,
            replayable: true,
            raw: expect.objectContaining({
                body: expect.objectContaining({
                    meta: expect.objectContaining({
                        annotatedBy: "custom-pack"
                    })
                })
            }),
            payload: expect.objectContaining({
                body: expect.objectContaining({
                    meta: expect.objectContaining({
                        annotatedBy: "custom-pack"
                    })
                })
            })
        })]);
    });

    it("ignores legacy global recorder config when no explicit recorder context is provided", () => {
        globalThis.__CH_BUS_RECORDER__ = {
            enabled: true,
            mode: BUS_RECORDER_MODES.MACRO_RECORD,
            allow: ["LEGACY_GLOBAL"]
        };

        recordBusSend(createEnvelope("LEGACY_GLOBAL", {
            id: "legacy-global"
        }));

        expect(getStoredLog("__CH_BUS_RECORDER_LOG__")).toEqual([]);
    });

    it("reports skipped recorder decisions through an explicit debug hook", () => {
        let recorded = [];
        let skipped = [];

        recordBusSend(createEnvelope("DOCUMENT_SAVE"), {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: ["OTHER_COMMAND"],
                onRecord(record) {
                    recorded.push(record);
                },
                onSkip(record) {
                    skipped.push(record);
                }
            }
        });

        expect(recorded).toEqual([]);
        expect(skipped).toEqual([expect.objectContaining({
            normalizedName: "DOCUMENT_SAVE",
            recordable: false,
            recordDecision: expect.objectContaining({
                ok: false,
                reason: "filter-blocked",
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                filterDecision: {
                    ok: false,
                    reason: "name-not-allowed",
                    positiveMatches: {
                        name: false,
                        family: false,
                        room: false
                    }
                }
            })
        })]);
    });

    it("applies recordable family profiles before macro allow filters", () => {
        let skipped = [];
        let recorded = [];

        let envelope = {
            head: "job",
            body: {
                name: "SELECTION_CHANGED",
                family: "event",
                room: "workspace.document",
                meta: {}
            }
        };

        recordBusSend(envelope, {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: ["SELECTION_CHANGED"],
                onRecord(record) {
                    recorded.push(record);
                },
                onSkip(record) {
                    skipped.push(record);
                }
            }
        });

        expect(recorded).toEqual([]);
        expect(skipped).toEqual([expect.objectContaining({
            normalizedName: "SELECTION_CHANGED",
            recordDecision: expect.objectContaining({
                ok: false,
                reason: "family-not-recordable",
                familyDecision: expect.objectContaining({
                    profile: "semantic-commands",
                    family: "event",
                    recordableFamilies: ["command", "request", "domain"]
                }),
                filterDecision: null
            })
        })]);

        recordBusSend(envelope, {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: ["SELECTION_CHANGED"],
                recordableFamilies: ["event"],
                onRecord(record) {
                    recorded.push(record);
                }
            }
        });

        expect(recorded).toEqual([expect.objectContaining({
            normalizedName: "SELECTION_CHANGED",
            recordDecision: expect.objectContaining({
                ok: true,
                familyDecision: expect.objectContaining({
                    source: "recordableFamilies",
                    recordableFamilies: ["event"]
                }),
                filterDecision: expect.objectContaining({
                    ok: true
                })
            })
        })]);
    });

    it("records platform-ui placement toggles through the platform policy pack", () => {
        let recorded = [];
        let skipped = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [PLATFORM_UI_REPLAY_POLICY_PACK]
        });

        recordBusSend(createPlatformUiJobMessage(PALETTES_TOGGLE_PLUGIN, {
            target: {
                pluginId: "InspectorPanel",
                instanceId: "leftInspector"
            },
            placementArea: "palettes"
        }), {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                store: false,
                replayContributionRegistry: registry,
                onRecord(record) {
                    recorded.push(record);
                },
                onSkip(record) {
                    skipped.push(record);
                }
            }
        });

        expect(skipped).toEqual([]);
        expect(recorded).toEqual([expect.objectContaining({
            normalizedName: PALETTES_TOGGLE_PLUGIN,
            family: "platform-ui",
            room: "platform.ui.placement",
            semanticKind: "semantic",
            transient: false,
            replayable: true,
            recordDecision: expect.objectContaining({
                ok: true,
                familyDecision: expect.objectContaining({
                    source: "recordableFamilies",
                    recordableFamilies: PLATFORM_UI_MACRO_RECORDABLE_FAMILIES
                })
            })
        })]);
    });

    it("skips platform-ui menu mutations through the platform policy pack", () => {
        let recorded = [];
        let skipped = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [PLATFORM_UI_REPLAY_POLICY_PACK]
        });

        recordBusSend(createPlatformUiJobMessage(CREATE_MENU_ITEMS, {
            menus: [{
                path: "Window/Debug"
            }]
        }), {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                store: false,
                replayContributionRegistry: registry,
                onRecord(record) {
                    recorded.push(record);
                },
                onSkip(record) {
                    skipped.push(record);
                }
            }
        });

        expect(recorded).toEqual([]);
        expect(skipped).toEqual([expect.objectContaining({
            normalizedName: CREATE_MENU_ITEMS,
            family: "platform-ui",
            room: "platform.ui.menu",
            semanticKind: "semantic",
            transient: false,
            replayable: false,
            recordDecision: expect.objectContaining({
                ok: false,
                reason: "filter-blocked",
                familyDecision: expect.objectContaining({
                    ok: true,
                    source: "recordableFamilies",
                    recordableFamilies: PLATFORM_UI_MACRO_RECORDABLE_FAMILIES
                }),
                filterDecision: expect.objectContaining({
                    ok: false,
                    reason: "name-not-allowed",
                    positiveMatches: {
                        name: false,
                        family: false,
                        room: false
                    }
                })
            })
        })]);
    });

    it("blocks transient messages before macro filters unless explicitly included", () => {
        let recorded = [];
        let skipped = [];
        let message = {
            head: "job",
            body: {
                name: "TAB_HOVER",
                family: "command",
                semantic: "transient",
                transient: true,
                meta: {}
            }
        };

        recordBusSend(message, {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: ["TAB_HOVER"],
                onRecord(record) {
                    recorded.push(record);
                },
                onSkip(record) {
                    skipped.push(record);
                }
            }
        });

        expect(recorded).toEqual([]);
        expect(skipped).toEqual([expect.objectContaining({
            normalizedName: "TAB_HOVER",
            semanticKind: "transient",
            transient: true,
            replayable: false,
            recordDecision: expect.objectContaining({
                ok: false,
                reason: "transient-message",
                semanticDecision: {
                    ok: false,
                    reason: "transient-message",
                    semanticKind: "transient",
                    transient: true,
                    includeTransient: false
                },
                familyDecision: null,
                filterDecision: null
            })
        })]);

        recordBusSend(message, {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: ["TAB_HOVER"],
                includeTransient: true,
                onRecord(record) {
                    recorded.push(record);
                }
            }
        });

        expect(recorded).toEqual([expect.objectContaining({
            normalizedName: "TAB_HOVER",
            semanticKind: "transient",
            transient: true,
            replayable: true,
            recordDecision: expect.objectContaining({
                ok: true,
                semanticDecision: expect.objectContaining({
                    ok: true,
                    includeTransient: true
                })
            })
        })]);
    });

    it("supports bus-scoped recorder config without global recorder state", () => {
        let customName = "CUSTOM_BUS_RECORD";
        let logs = new Map();
        let contributionStates = new Map();
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "custom",
                getDefaultMacroRecordAllowlist() {
                    return [customName];
                },
                createRecorderSession() {
                    return {
                        annotateRecord(record) {
                            record.raw.body.meta.annotatedBy = "bus-config";
                            record.payload.body.meta.annotatedBy = "bus-config";
                        },
                        syncDispatchState() {
                        }
                    };
                }
            }]
        });
        let bus = {
            ensureRecordReplayLog(key) {
                if (!logs.has(key)) {
                    logs.set(key, []);
                }
                return logs.get(key);
            },
            getRecordReplayLog(key) {
                return logs.get(key) || null;
            },
            getRecorderContributionState(key) {
                return contributionStates.get(key) || null;
            },
            setRecorderContributionState(key, state) {
                contributionStates.set(key, state);
            },
            getRecorderConfig() {
                return {
                    mode: BUS_RECORDER_MODES.MACRO_RECORD,
                    logKey: "__TEST_BUS_RECORDER_LOG_CUSTOM__",
                    contributionStateKey: "__TEST_BUS_RECORDER_CONTRIBUTIONS_CUSTOM__",
                    replayContributionRegistry: registry
                };
            }
        };

        recordBusSend(createEnvelope(customName, {
            id: "bus-custom-1"
        }), {
            bus: bus
        });

        expect(getStoredLog("__TEST_BUS_RECORDER_LOG_CUSTOM__")).toEqual([]);
        expect(bus.getRecordReplayLog("__TEST_BUS_RECORDER_LOG_CUSTOM__")).toEqual([expect.objectContaining({
            normalizedName: customName,
            raw: expect.objectContaining({
                body: expect.objectContaining({
                    meta: expect.objectContaining({
                        annotatedBy: "bus-config"
                    })
                })
            })
        })]);
        expect(bus.getRecorderContributionState("__TEST_BUS_RECORDER_CONTRIBUTIONS_CUSTOM__")).toBeTruthy();
    });

    it("uses bus-scoped recorder policy pack filters as defaults", () => {
        let recorded = [];
        let skipped = [];
        let registry = createReplayContributionRegistry({
            policyPacks: [{
                id: "document",
                getRecorderPolicyConfig() {
                    return {
                        allow: ["DOCUMENT_SAVE"],
                        allowFamilies: ["command"],
                        allowRooms: ["workspace.document"]
                    };
                }
            }]
        });
        let bus = {
            getReplayContributionRegistry() {
                return registry;
            },
            getRecorderConfig() {
                return {
                    mode: BUS_RECORDER_MODES.MACRO_RECORD,
                    store: false,
                    onRecord(record) {
                        recorded.push(record);
                    },
                    onSkip(record) {
                        skipped.push(record);
                    }
                };
            }
        };

        recordBusSend({
            head: "job",
            body: {
                name: "DOCUMENT_SAVE",
                family: "command",
                room: "workspace.document.selection",
                meta: {}
            }
        }, {
            bus: bus
        });
        recordBusSend({
            head: "job",
            body: {
                name: "DOCUMENT_SAVE",
                family: "command",
                room: "workspace.other",
                meta: {}
            }
        }, {
            bus: bus
        });

        expect(recorded).toEqual([expect.objectContaining({
            normalizedName: "DOCUMENT_SAVE",
            room: "workspace.document.selection",
            replayable: true
        })]);
        expect(skipped).toEqual([expect.objectContaining({
            normalizedName: "DOCUMENT_SAVE",
            room: "workspace.other",
            recordDecision: expect.objectContaining({
                reason: "filter-blocked",
                filterDecision: expect.objectContaining({
                    reason: "room-not-allowed"
                })
            })
        })]);
        expect(createBusRecorderSummary(recorded, skipped)).toEqual({
            totalCount: 2,
            recordedCount: 1,
            skippedCount: 1,
            replayableCount: 1,
            recordReasons: [{
                reason: "filter-blocked",
                count: 1
            }],
            semanticReasons: [],
            familyReasons: [],
            filterReasons: [{
                reason: "room-not-allowed",
                count: 1
            }],
            rooms: {
                recorded: {
                    count: 1,
                    roomCount: 1,
                    unscopedCount: 0,
                    rooms: [{
                        room: "workspace.document.selection",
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
            trace: {
                recorded: {
                    totalRecords: 1,
                    traced: 0,
                    untraced: 1,
                    chainCount: 0,
                    uncorrelated: 1,
                    warnings: 1,
                    cycleCount: 0,
                    orphanCount: 0,
                    duplicateMessageIdCount: 0,
                    repeatedSignatureCount: 0,
                    repeatedSignatures: [],
                    warningGroups: [{
                        reason: "missing-causality",
                        count: 1,
                        indexes: [0],
                        normalizedNames: ["DOCUMENT_SAVE"],
                        correlationIds: [],
                        messageIds: [],
                        causationIds: []
                    }]
                },
                skipped: {
                    totalRecords: 1,
                    traced: 0,
                    untraced: 1,
                    chainCount: 0,
                    uncorrelated: 1,
                    warnings: 1,
                    cycleCount: 0,
                    orphanCount: 0,
                    duplicateMessageIdCount: 0,
                    repeatedSignatureCount: 0,
                    repeatedSignatures: [],
                    warningGroups: [{
                        reason: "missing-causality",
                        count: 1,
                        indexes: [0],
                        normalizedNames: ["DOCUMENT_SAVE"],
                        correlationIds: [],
                        messageIds: [],
                        causationIds: []
                    }]
                }
            },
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

    it("does not inject workspace alias metadata without an explicit workspace replay registry", () => {
        let records = [];

        recordBusSend(createEnvelope(WORKSPACE_OPEN_CONTEXT), {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: [WORKSPACE_OPEN_CONTEXT],
                onRecord(record) {
                    records.push(record);
                }
            }
        });

        expect(records).toHaveLength(1);
        expect(records[0].raw.body.meta.contextAlias).toBeUndefined();
    });

    it("keeps workspace macro alias tracking in the default workspace policy pack", () => {
        let activeContextId = null;
        let contexts = [];
        let workspaceRegistry = createWorkspaceReplayContributionRegistry();
        let tabbedPane = {
            getActiveContextId() {
                return activeContextId;
            },
            hasContext(contextId) {
                return contexts.includes(contextId);
            },
            getContextDescriptors() {
                return contexts.map((contextId) => ({
                    contextId: contextId
                }));
            }
        };
        let bus = {
            getCapabilityResolver() {
                return {
                    resolve(name, options) {
                        if (name !== "workspace-host" || options == null || options.scope !== "global") {
                            return null;
                        }

                        return {
                            capability: {
                                name: "workspace-host",
                                scope: "global",
                                actions: ["inspect-contexts"]
                            },
                            provider: {
                                pluginId: "TabbedPane",
                                instanceId: null,
                                state: "active",
                                visual: false
                            },
                            ready: true,
                            deferred: false,
                            api: tabbedPane
                        };
                    }
                };
            }
        };

        bus.getRecorderConfig = function() {
            return {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: WORKSPACE_REPLAY_PRESET.macroRecordAllowlists.session,
                logKey: "__TEST_BUS_RECORDER_LOG__",
                contributionStateKey: "__TEST_BUS_RECORDER_CONTRIBUTIONS__",
                replayContributionRegistry: workspaceRegistry
            };
        };
        bus.ensureRecordReplayLog = function(key) {
            if (!this.logs) {
                this.logs = new Map();
            }
            if (!this.logs.has(key)) {
                this.logs.set(key, []);
            }
            return this.logs.get(key);
        };
        bus.getRecordReplayLog = function(key) {
            return this.logs != null ? (this.logs.get(key) || null) : null;
        };
        bus.getRecorderContributionState = function(key) {
            return this.contributionStates != null ? (this.contributionStates.get(key) || null) : null;
        };
        bus.setRecorderContributionState = function(key, state) {
            if (!this.contributionStates) {
                this.contributionStates = new Map();
            }
            this.contributionStates.set(key, state);
        };

        recordBusSend(createEnvelope(WORKSPACE_OPEN_CONTEXT), {
            bus: bus
        });
        let openLog = bus.getRecordReplayLog("__TEST_BUS_RECORDER_LOG__");
        expect(openLog).toHaveLength(1);
        expect(openLog[0].raw.body.meta.contextAlias).toBe(OPEN_CONTEXT_ALIAS_PREFIX + "1");

        activeContextId = "ctx-1";
        contexts = ["ctx-1"];
        syncBusDispatchState({
            name: WORKSPACE_OPEN_CONTEXT
        }, {
            bus: bus
        });

        recordBusSend(createEnvelope(WORKSPACE_SELECT_CONTEXT, {
            contextId: "ctx-1"
        }), {
            bus: bus
        });
        let selectLog = bus.getRecordReplayLog("__TEST_BUS_RECORDER_LOG__");
        expect(selectLog).toHaveLength(2);
        expect(selectLog[1].raw.body.meta.contextAlias).toBe(OPEN_CONTEXT_ALIAS_PREFIX + "1");

        recordBusSend(createEnvelope(WORKSPACE_SET_ACTIVE_VIEW, {
            contextId: "ctx-1",
            viewId: "source"
        }), {
            bus: bus
        });
        let viewLog = bus.getRecordReplayLog("__TEST_BUS_RECORDER_LOG__");
        expect(viewLog).toHaveLength(3);
        expect(viewLog[2].raw.body.meta.contextAlias).toBe(OPEN_CONTEXT_ALIAS_PREFIX + "1");
        expect(viewLog[2].raw.body.meta.viewId).toBe("source");
    });

    it("records family and room descriptors and can filter macro records by them", () => {
        let records = [];
        let envelope = {
            head: "job",
            body: {
                name: "DOCUMENT_SAVE",
                family: "command",
                room: "workspace.document",
                meta: {
                    id: "doc-1",
                    messageId: "msg-save-1",
                    source: {
                        pluginId: "SaveButton",
                        instanceId: "saveButton"
                    },
                    target: {
                        pluginId: "DocumentEditor",
                        instanceId: "documentEditor"
                    },
                    correlationId: "corr-save-1",
                    causationId: "click-save-1"
                }
            }
        };

        recordBusSend(envelope, {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allowFamilies: ["command"],
                allowRooms: ["workspace.document"],
                onRecord(record) {
                    records.push(record);
                }
            }
        });

        expect(records).toEqual([expect.objectContaining({
            normalizedName: "DOCUMENT_SAVE",
            family: "command",
            room: "workspace.document",
            causality: {
                source: {
                    instanceId: "saveButton",
                    pluginId: "SaveButton"
                },
                target: {
                    instanceId: "documentEditor",
                    pluginId: "DocumentEditor"
                },
                messageId: "msg-save-1",
                correlationId: "corr-save-1",
                causationId: "click-save-1"
            },
            causalityKey: createBusMessageCausalityKey(envelope),
            replayable: true
        })]);
    });

    it("treats allowRooms as hierarchical room branches during recording", () => {
        let records = [];

        recordBusSend({
            head: "job",
            body: {
                name: "ROOM_BRANCH_RECORD",
                family: "command",
                room: "workspace.document.selection",
                meta: {
                    id: "room-1"
                }
            }
        }, {
            config: {
                mode: BUS_RECORDER_MODES.MACRO_RECORD,
                allow: ["ROOM_BRANCH_RECORD"],
                allowFamilies: ["command"],
                allowRooms: ["workspace"],
                onRecord(record) {
                    records.push(record);
                }
            }
        });

        expect(records).toHaveLength(1);
        expect(records[0]).toEqual(expect.objectContaining({
            normalizedName: "ROOM_BRANCH_RECORD",
            room: "workspace.document.selection",
            replayable: true,
            recordDecision: expect.objectContaining({
                filterDecision: expect.objectContaining({
                    roomMatches: {
                        allow: "workspace",
                        exclude: null
                    }
                })
            })
        }));
    });

});
