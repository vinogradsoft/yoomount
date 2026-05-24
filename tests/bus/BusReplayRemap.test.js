import {describe, expect, it} from "vitest";
import {
    applyBusReplayRemap,
    createBusReplayRemapDiagnostics,
    hasBusReplayRemapRules,
    mergeBusReplayRemapConfig,
    normalizeBusReplayRemapConfig
} from "../../src/bus/BusReplayRemap.js";

describe("BusReplayRemap", () => {

    it("normalizes and merges context and instance id remap rules", () => {
        expect(normalizeBusReplayRemapConfig({
            contextIds: {
                "ctx-old": "ctx-new",
                "ctx-same": "ctx-same"
            },
            instanceIds: {
                "panel-old": "panel-new"
            }
        })).toEqual({
            contextIds: {
                "ctx-old": "ctx-new"
            },
            instanceIds: {
                "panel-old": "panel-new"
            },
            rules: []
        });

        expect(mergeBusReplayRemapConfig({
            contextIds: {
                "ctx-old": "ctx-base"
            }
        }, {
            contextIds: {
                "ctx-old": "ctx-override"
            },
            instanceIds: {
                "panel-old": "panel-new"
            }
        })).toEqual({
            contextIds: {
                "ctx-old": "ctx-override"
            },
            instanceIds: {
                "panel-old": "panel-new"
            },
            rules: []
        });
        expect(hasBusReplayRemapRules({
            instanceIds: {
                "panel-old": "panel-new"
            }
        })).toBe(true);
    });

    it("rejects ambiguous or legacy remap config fields", () => {
        expect(() => normalizeBusReplayRemapConfig({
            contextAlias: "@active"
        })).toThrow("contextAlias");

        expect(() => normalizeBusReplayRemapConfig({
            contextIds: {
                "": "ctx-live"
            }
        })).toThrow("Replay remap contextIds keys must be non-empty strings");

        expect(() => normalizeBusReplayRemapConfig({
            rules: [{
                id: "same"
            }, {
                id: "same"
            }]
        })).toThrow('Duplicate replay remap rule id "same"');

        expect(() => normalizeBusReplayRemapConfig({
            rules: [{
                match: {
                    target: {
                        pluginId: "VectorEditor"
                    }
                }
            }]
        })).toThrow("plugin match must use pluginIds");

        expect(() => normalizeBusReplayRemapConfig({
            rules: [{
                match: {
                    target: {
                        instanceName: "legacyEditor"
                    }
                }
            }]
        })).toThrow("instance match must use instanceIds");
    });

    it("reports matched rule conflicts unless the later rule explicitly overrides", () => {
        let conflict = applyBusReplayRemap({
            head: "job",
            body: {
                name: "PATCH_SELECTION",
                family: "command",
                room: "editor.vector.selection",
                meta: {
                    contextId: "ctx-recorded"
                }
            }
        }, {
            rules: [{
                id: "base-room",
                match: {
                    rooms: ["editor.vector"]
                },
                contextIds: {
                    "ctx-recorded": "ctx-base"
                }
            }, {
                id: "option-room",
                match: {
                    rooms: ["editor.vector"]
                },
                contextIds: {
                    "ctx-recorded": "ctx-option"
                }
            }]
        });

        expect(conflict.raw.body.meta.contextId).toBe("ctx-option");
        expect(conflict.conflicts).toEqual([{
            code: "conflicting-remap-rule",
            kind: "contextId",
            from: "ctx-recorded",
            previous: {
                to: "ctx-base",
                ruleId: "base-room"
            },
            next: {
                to: "ctx-option",
                ruleId: "option-room"
            }
        }]);
        expect(conflict.overrides).toEqual([]);

        let override = applyBusReplayRemap({
            head: "job",
            body: {
                name: "PATCH_SELECTION",
                family: "command",
                room: "editor.vector.selection",
                meta: {
                    contextId: "ctx-recorded"
                }
            }
        }, {
            rules: [{
                id: "base-room",
                match: {
                    rooms: ["editor.vector"]
                },
                contextIds: {
                    "ctx-recorded": "ctx-base"
                }
            }, {
                id: "option-room",
                overrides: ["base-room"],
                match: {
                    rooms: ["editor.vector"]
                },
                contextIds: {
                    "ctx-recorded": "ctx-option"
                }
            }]
        });

        expect(override.raw.body.meta.contextId).toBe("ctx-option");
        expect(override.conflicts).toEqual([]);
        expect(override.overrides).toEqual([{
            code: "overridden-remap-rule",
            kind: "contextId",
            from: "ctx-recorded",
            previous: {
                to: "ctx-base",
                ruleId: "base-room"
            },
            next: {
                to: "ctx-option",
                ruleId: "option-room"
            }
        }]);
    });

    it("applies remap rules to replay meta without changing plugin ids", () => {
        let raw = {
            head: "job",
            body: {
                name: "DOCUMENT_SAVE",
                meta: {
                    contextId: "ctx-old",
                    id: "ctx-old",
                    tabId: "ctx-old",
                    instanceId: "local-old",
                    source: {
                        pluginId: "SourcePlugin",
                        instanceId: "source-old"
                    },
                    target: {
                        pluginId: "TargetPlugin",
                        instanceId: "target-old"
                    }
                }
            }
        };

        let decision = applyBusReplayRemap(raw, {
            contextIds: {
                "ctx-old": "ctx-new"
            },
            instanceIds: {
                "local-old": "local-new",
                "source-old": "source-new",
                "target-old": "target-new"
            }
        });

        expect(decision.raw.body.meta).toEqual({
            contextId: "ctx-new",
            id: "ctx-new",
            tabId: "ctx-new",
            instanceId: "local-old",
            source: {
                pluginId: "SourcePlugin",
                instanceId: "source-new"
            },
            target: {
                pluginId: "TargetPlugin",
                instanceId: "target-new"
            }
        });
        expect(decision.applied).toEqual([
            {kind: "contextId", path: "meta.contextId", from: "ctx-old", to: "ctx-new", source: "global", ruleId: null},
            {kind: "contextId", path: "meta.id", from: "ctx-old", to: "ctx-new", source: "global", ruleId: null},
            {kind: "contextId", path: "meta.tabId", from: "ctx-old", to: "ctx-new", source: "global", ruleId: null},
            {kind: "instanceId", path: "meta.source.instanceId", from: "source-old", to: "source-new", source: "global", ruleId: null},
            {kind: "instanceId", path: "meta.target.instanceId", from: "target-old", to: "target-new", source: "global", ruleId: null}
        ]);
    });

    it("applies scoped remap rules by room branch and plugin target", () => {
        let raw = {
            head: "job",
            body: {
                name: "PATCH_SELECTION",
                family: "command",
                room: "editor.vector.selection",
                meta: {
                    contextId: "ctx-old",
                    target: {
                        pluginId: "VectorEditor",
                        instanceId: "editor-old"
                    }
                }
            }
        };

        let decision = applyBusReplayRemap(raw, {
            contextIds: {
                "ctx-old": "ctx-global"
            },
            rules: [{
                id: "vector-editor-room",
                match: {
                    rooms: ["editor.vector"],
                    target: {
                        pluginIds: ["VectorEditor"]
                    }
                },
                contextIds: {
                    "ctx-old": "ctx-vector"
                },
                instanceIds: {
                    "editor-old": "editor-live"
                }
            }]
        });

        expect(decision.matchedRuleIds).toEqual(["vector-editor-room"]);
        expect(decision.raw.body.meta.contextId).toBe("ctx-vector");
        expect(decision.raw.body.meta.target.instanceId).toBe("editor-live");
        expect(decision.applied).toEqual([
            {
                kind: "contextId",
                path: "meta.contextId",
                from: "ctx-old",
                to: "ctx-vector",
                source: "rule",
                ruleId: "vector-editor-room"
            },
            {
                kind: "instanceId",
                path: "meta.target.instanceId",
                from: "editor-old",
                to: "editor-live",
                source: "rule",
                ruleId: "vector-editor-room"
            }
        ]);
    });

    it("supports exact and wildcard room rules for scoped remap", () => {
        let raw = {
            head: "job",
            body: {
                name: "PATCH_SELECTION",
                family: "command",
                room: "editor.vector.selection.deep",
                meta: {
                    contextId: "ctx-old"
                }
            }
        };

        let decision = applyBusReplayRemap(raw, {
            rules: [{
                id: "exact-vector",
                match: {
                    rooms: ["=editor.vector"]
                },
                contextIds: {
                    "ctx-old": "ctx-exact"
                }
            }, {
                id: "direct-vector-child",
                match: {
                    rooms: ["editor.vector/*"]
                },
                contextIds: {
                    "ctx-old": "ctx-child"
                }
            }, {
                id: "deep-vector",
                match: {
                    rooms: ["editor.vector/**"]
                },
                contextIds: {
                    "ctx-old": "ctx-deep"
                }
            }]
        });

        expect(decision.matchedRuleIds).toEqual(["deep-vector"]);
        expect(decision.raw.body.meta.contextId).toBe("ctx-deep");
        expect(decision.applied).toEqual([
            {
                kind: "contextId",
                path: "meta.contextId",
                from: "ctx-old",
                to: "ctx-deep",
                source: "rule",
                ruleId: "deep-vector"
            }
        ]);
    });

    it("summarizes remap applications and unused rules", () => {
        let diagnostics = createBusReplayRemapDiagnostics([{
            index: 0,
            normalizedName: "PATCH_SELECTION",
            family: "command",
            room: "editor.vector.selection",
            matchedRuleIds: ["vector-editor-room"],
            remap: [{
                kind: "contextId",
                path: "meta.contextId",
                from: "ctx-old",
                to: "ctx-vector",
                source: "rule",
                ruleId: "vector-editor-room"
            }]
        }], {
            rules: [{
                id: "vector-editor-room",
                match: {
                    rooms: ["editor.vector"]
                },
                contextIds: {
                    "ctx-old": "ctx-vector"
                }
            }, {
                id: "unused-room",
                match: {
                    rooms: ["editor.unused"]
                },
                contextIds: {
                    "ctx-missing": "ctx-live"
                }
            }]
        });

        expect(diagnostics.active).toBe(true);
        expect(diagnostics.applications).toEqual([expect.objectContaining({
            index: 0,
            matchedRuleIds: ["vector-editor-room"],
            matchedRules: [{
                id: "vector-editor-room",
                roomMatch: "editor.vector"
            }],
            applied: [expect.objectContaining({
                from: "ctx-old",
                to: "ctx-vector"
            })]
        })]);
        expect(diagnostics.rules).toEqual([
            expect.objectContaining({
                id: "vector-editor-room",
                matchedCount: 1,
                appliedCount: 1,
                roomMatches: {
                    count: 1,
                    rules: [{
                        rule: "editor.vector",
                        count: 1
                    }]
                }
            }),
            expect.objectContaining({
                id: "unused-room",
                matchedCount: 0,
                appliedCount: 0,
                roomMatches: {
                    count: 0,
                    rules: []
                }
            })
        ]);
        expect(diagnostics.roomMatches).toEqual({
            count: 1,
            rules: [{
                rule: "editor.vector",
                count: 1
            }]
        });
        expect(diagnostics.conflicts).toEqual([]);
        expect(diagnostics.overrides).toEqual([]);
        expect(diagnostics.unusedRules).toEqual(["unused-room"]);
        expect(diagnostics.warnings).toContainEqual({
            code: "unused-remap-rule",
            ruleId: "unused-room"
        });
    });

});
