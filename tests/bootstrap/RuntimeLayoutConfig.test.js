import {describe, expect, it} from "vitest";
import {
    createFrameEnvironmentDefinition,
    diagnoseRuntimeLayoutConfig,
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

    it("diagnoses canonical layout config without throwing", () => {
        expect(diagnoseRuntimeLayoutConfig({
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center"
                }, {
                    component: "Palettes",
                    role: "right"
                }]
            }
        })).toEqual({
            healthy: true,
            summary: {
                children: 2,
                issues: 0,
                errors: 0,
                warnings: 0
            },
            issues: []
        });
    });

    it("diagnoses invalid layout config without throwing", () => {
        expect(diagnoseRuntimeLayoutConfig({
            children: [{
                component: "TopLevelPanel",
                role: "left"
            }],
            layout: {
                children: {}
            }
        })).toEqual({
            healthy: false,
            summary: {
                children: 0,
                issues: 2,
                errors: 2,
                warnings: 0
            },
            issues: [{
                code: "top-level-layout-fields",
                severity: "error",
                message: "Runtime config layout fields must be declared under layout",
                details: {
                    fields: ["children"]
                }
            }, {
                code: "layout-normalization-failed",
                severity: "error",
                message: "Runtime config layout fields must be declared under layout; found top-level children",
                details: {
                    errorName: "Error"
                }
            }]
        });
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
