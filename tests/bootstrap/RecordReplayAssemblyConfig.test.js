import {describe, expect, it} from "vitest";
import {
    normalizeRecordReplayConfig,
    normalizeRecordReplayDebugConfig,
    RECORD_REPLAY_RECORDABLE_PROFILES,
    RECORD_REPLAY_RECORDER_MODES,
    RECORD_REPLAY_RECORDER_PHASES
} from "../../src/bootstrap/RecordReplayAssemblyConfig.js";

describe("RecordReplayAssemblyConfig", () => {

    it("normalizes automation.recordReplay into one canonical shape", () => {
        let normalized = normalizeRecordReplayConfig({
            presets: [
                "workspace",
                {
                    id: "workspace"
                },
                {
                    id: "document"
                }
            ],
            replay: {
                allowlistProfile: "session",
                allow: ["A", "A", "C"],
                includeTransient: true,
                remap: {
                    contextIds: {
                        "ctx-old": "ctx-new"
                    },
                    instanceIds: {
                        "panel-old": "panel-new"
                    },
                    rules: [{
                        id: "workspace-room",
                        match: {
                            rooms: ["workspace"]
                        },
                        contextIds: {
                            "ctx-room-old": "ctx-room-new"
                        }
                    }]
                },
                causalityPolicy: {
                    blockGraphWarnings: ["causality-cycle"]
                },
                delayMs: 10
            },
            recorder: {
                enabled: true,
                mode: "macro-record",
                allowlistProfile: "session",
                allow: ["A", "A", "B", ""],
                recordableProfile: "semantic-trace",
                recordableFamilies: ["command", "command", ""],
                phases: ["send", "dispatch", "invalid"],
                includeRemote: true,
                includeTransient: true,
                max: 100
            },
            debug: true
        });

        expect(normalized).toEqual({
            presets: [
                {id: "workspace"},
                {id: "document"}
            ],
            replay: {
                allowlistProfile: "session",
                allow: ["A", "C"],
                allowFamilies: [],
                allowRooms: [],
                excludeNames: [],
                excludeFamilies: [],
                excludeRooms: [],
                remap: {
                    contextIds: {
                        "ctx-old": "ctx-new"
                    },
                    instanceIds: {
                        "panel-old": "panel-new"
                    },
                    rules: [{
                        id: "workspace-room",
                        match: {
                            names: [],
                            families: [],
                            rooms: ["workspace"],
                            source: {
                                pluginIds: [],
                                instanceIds: []
                            },
                            target: {
                                pluginIds: [],
                                instanceIds: []
                            }
                        },
                        contextIds: {
                            "ctx-room-old": "ctx-room-new"
                        },
                        instanceIds: {},
                        overrides: []
                    }]
                },
                includeTransient: true,
                causalityPolicy: {
                    mode: "throw",
                    maxRepeatedSignaturePerCorrelation: 32,
                    maxTrackedCorrelations: 256,
                    maxTrackedMessagesPerCorrelation: 512,
                    blockGraphWarnings: ["causality-cycle"]
                },
                delayMs: 10
            },
            recorder: {
                enabled: true,
                mode: "macro-record",
                allowlistProfile: "session",
                allow: ["A", "B"],
                recordableProfile: "semantic-trace",
                recordableFamilies: ["command"],
                allowFamilies: [],
                allowRooms: [],
                excludeNames: [],
                excludeFamilies: [],
                excludeRooms: [],
                phases: ["send", "dispatch"],
                includeRemote: true,
                includePlatformUi: false,
                includeTransient: true,
                store: true,
                console: false,
                max: 100,
                logKey: null,
                contributionStateKey: null
            },
            debug: {
                enabled: true
            }
        });
    });

    it("normalizes recordReplay.debug from boolean and object inputs", () => {
        expect(normalizeRecordReplayDebugConfig(true)).toEqual({
            enabled: true
        });
        expect(normalizeRecordReplayDebugConfig({
            enabled: false
        })).toEqual({
            enabled: false
        });
    });

    it("exports the supported recorder vocabulary", () => {
        expect(RECORD_REPLAY_RECORDER_MODES).toContain("macro-record");
        expect(RECORD_REPLAY_RECORDER_PHASES).toEqual(["send", "dispatch"]);
        expect(RECORD_REPLAY_RECORDABLE_PROFILES).toContain("semantic-commands");
    });

    it("rejects unsupported recordable family profiles", () => {
        expect(() => normalizeRecordReplayConfig({
            recorder: {
                recordableProfile: "missing-profile"
            }
        })).toThrow('Unsupported recordReplay.recorder.recordableProfile "missing-profile"');
    });

});
