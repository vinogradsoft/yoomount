import {describe, expect, it} from "vitest";
import {
    assertPluginRuntimeTargetIdentityConsistent,
    createPluginRuntimeTargetKey,
    normalizePluginRuntimeTarget
} from "../../src/bus/PluginRuntimeTarget.js";

describe("PluginRuntimeTarget", () => {

    it("normalizes canonical runtime targets", () => {
        expect(normalizePluginRuntimeTarget("PlugVis")).toEqual({
            pluginId: "PlugVis",
            instanceId: null
        });
        expect(normalizePluginRuntimeTarget({
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        })).toEqual({
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        });
        expect(createPluginRuntimeTargetKey({
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        })).toBe("instance:rightInspectorTool");
    });

    it("rejects top-level identity beside canonical target", () => {
        expect(() => normalizePluginRuntimeTarget({
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        })).toThrow("Plugin runtime target identity fields must agree");
        expect(() => assertPluginRuntimeTargetIdentityConsistent({
            pluginId: "InspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        })).toThrow("Plugin runtime target identity fields must agree");
    });

    it("rejects split identity beside target", () => {
        expect(() => normalizePluginRuntimeTarget({
            pluginId: "OtherTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        })).toThrow("Plugin runtime target identity fields must agree");

        expect(() => createPluginRuntimeTargetKey({
            instanceId: "leftInspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        })).toThrow("Plugin runtime target identity fields must agree");
    });

    it("rejects instanceName in runtime targets", () => {
        expect(() => normalizePluginRuntimeTarget({
            target: {
                pluginId: "InspectorTool",
                instanceName: "rightInspectorTool"
            }
        })).toThrow("Plugin runtime target instance identity must use instanceId");

        expect(() => normalizePluginRuntimeTarget({
            pluginId: "InspectorTool",
            instanceName: "rightInspectorTool"
        })).toThrow("Plugin runtime target instance identity must use instanceId");

        expect(() => createPluginRuntimeTargetKey({
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool",
                instanceName: "rightInspectorTool"
            }
        })).toThrow("Plugin runtime target instance identity must use instanceId");
    });

});
