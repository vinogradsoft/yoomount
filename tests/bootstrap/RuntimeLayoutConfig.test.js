import {describe, expect, it} from "vitest";
import {
    createFrameEnvironmentDefinition,
    normalizeRuntimeLayoutConfig
} from "../../src/bootstrap/RuntimeLayoutConfig.js";

describe("RuntimeLayoutConfig", () => {

    it("normalizes layout children through the component node contract", () => {
        let jsonObject = {
            plugins: {
                assembly: [{
                    target: {
                        pluginId: "AssemblyOnlyPanel",
                        instanceId: null
                    },
                    presentation: {
                        placementArea: "right"
                    }
                }]
            },
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center",
                    space: "ignored-center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceName: "workspaceTabs",
                        room: "workspace.host"
                    }
                }]
            }
        };

        expect(normalizeRuntimeLayoutConfig(jsonObject).children).toEqual([{
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceName: "workspaceTabs",
                room: "workspace.host"
            }
        }]);
        expect(createFrameEnvironmentDefinition(jsonObject).children).toEqual([{
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceName: "workspaceTabs",
                room: "workspace.host"
            }
        }]);
    });

    it("rejects non-array children in canonical layout input", () => {
        expect(() => normalizeRuntimeLayoutConfig({
            layout: {
                children: {}
            }
        })).toThrow("layout.children must be an array");
    });

    it("rejects top-level layout-owned fields in runtime config input", () => {
        let jsonObject = {
            runtime: {
                pluginId: "TopLevelRootFrame"
            },
            roleOverrides: {
                right: "[data-top-level-right]"
            },
            children: [{
                component: "TabbedPane",
                role: "center"
            }]
        };

        expect(() => normalizeRuntimeLayoutConfig(jsonObject))
            .toThrow("Runtime config layout fields must be declared under layout; found top-level runtime, roleOverrides, children");
        expect(() => createFrameEnvironmentDefinition(jsonObject))
            .toThrow("Runtime config layout fields must be declared under layout; found top-level runtime, roleOverrides, children");
    });

    it("rejects ambiguous top-level layout-owned fields even when layout exists", () => {
        let jsonObject = {
            children: [{
                component: "TopLevelPanel",
                role: "left"
            }],
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center"
                }]
            }
        };

        expect(() => normalizeRuntimeLayoutConfig(jsonObject))
            .toThrow("Runtime config layout fields must be declared under layout; found top-level children");
    });

});
