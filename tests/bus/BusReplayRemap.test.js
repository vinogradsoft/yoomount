import {describe, expect, it} from "vitest";
import {
    applyBusReplayRemap,
    hasBusReplayRemapRules,
    mergeBusReplayRemapConfig,
    normalizeBusReplayRemapConfig
} from "../../src/bus/BusReplayRemap.js";

describe("BusReplayRemap", () => {

    it("normalizes and merges context and instance id remap rules", () => {
        expect(normalizeBusReplayRemapConfig({
            contextIds: {
                "ctx-old": "ctx-new",
                "ctx-same": "ctx-same",
                "": "missing"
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
            }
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
            }
        });
        expect(hasBusReplayRemapRules({
            instanceIds: {
                "panel-old": "panel-new"
            }
        })).toBe(true);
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
            instanceId: "local-new",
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
            {kind: "contextId", path: "meta.contextId", from: "ctx-old", to: "ctx-new"},
            {kind: "contextId", path: "meta.id", from: "ctx-old", to: "ctx-new"},
            {kind: "contextId", path: "meta.tabId", from: "ctx-old", to: "ctx-new"},
            {kind: "instanceId", path: "meta.instanceId", from: "local-old", to: "local-new"},
            {kind: "instanceId", path: "meta.source.instanceId", from: "source-old", to: "source-new"},
            {kind: "instanceId", path: "meta.target.instanceId", from: "target-old", to: "target-new"}
        ]);
    });

});
