import {describe, expect, it} from "vitest";
import {
    createFrameEnvironmentDefinition,
    diagnoseRuntimeLayoutConfig,
    normalizeRuntimeLayoutConfig,
    writeFrameLayoutConfig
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
                        instanceId: "workspaceTabs",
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
                instanceId: "workspaceTabs",
                room: "workspace.host"
            }
        }]);
        expect(createFrameEnvironmentDefinition(jsonObject).children).toEqual([{
            component: "TabbedPane",
            role: "center",
            runtime: {
                pluginId: "WorkspaceTabs",
                instanceId: "workspaceTabs",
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
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs"
                    }
                }, {
                    component: "Palettes",
                    role: "right",
                    children: [{
                        component: "TabbedPane",
                        role: "default",
                        runtime: {
                            pluginId: "InspectorTabs",
                            instanceId: "inspectorTabs"
                        }
                    }]
                }]
            }
        })).toEqual({
            healthy: true,
            summary: {
                children: 2,
                runtimeNodes: 2,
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
                runtimeNodes: 0,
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

    it("diagnoses duplicate layout runtime targets", () => {
        expect(diagnoseRuntimeLayoutConfig({
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs"
                    }
                }, {
                    component: "Palettes",
                    role: "right",
                    children: [{
                        component: "TabbedPane",
                        role: "default",
                        runtime: {
                            pluginId: "WorkspaceTabs",
                            instanceId: "workspaceTabs"
                        }
                    }]
                }]
            }
        })).toEqual({
            healthy: false,
            summary: {
                children: 2,
                runtimeNodes: 2,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "duplicate-layout-runtime-target",
                severity: "error",
                message: "Layout runtime target must be unique inside layout.children",
                details: {
                    path: "layout.children[1].children[0]",
                    firstPath: "layout.children[0]",
                    target: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs"
                    }
                }
            }]
        });
    });

    it("diagnoses slot state child runtime targets", () => {
        expect(diagnoseRuntimeLayoutConfig({
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs"
                    }
                }, {
                    component: "Palettes",
                    role: "right",
                    state: {
                        slots: [{
                            id: "palette-bravo",
                            target: {
                                pluginId: "BravoPanel",
                                instanceId: null
                            },
                            children: [{
                                component: "TabbedPane",
                                role: "control",
                                runtime: {
                                    pluginId: "WorkspaceTabs",
                                    instanceId: "workspaceTabs"
                                }
                            }]
                        }]
                    }
                }]
            }
        })).toEqual({
            healthy: false,
            summary: {
                children: 2,
                runtimeNodes: 2,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "duplicate-layout-runtime-target",
                severity: "error",
                message: "Layout runtime target must be unique inside layout.children",
                details: {
                    path: "layout.children[1].state.slots[0].children[0]",
                    firstPath: "layout.children[0]",
                    target: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs"
                    }
                }
            }]
        });
    });

    it("diagnoses layout runtime instanceName aliases", () => {
        expect(diagnoseRuntimeLayoutConfig({
            layout: {
                children: [{
                    component: "TabbedPane",
                    role: "center",
                    runtime: {
                        pluginId: "WorkspaceTabs",
                        instanceId: "workspaceTabs",
                        instanceName: "workspaceTabsAlias"
                    }
                }]
            }
        })).toEqual({
            healthy: false,
            summary: {
                children: 0,
                runtimeNodes: 0,
                issues: 2,
                errors: 2,
                warnings: 0
            },
            issues: [{
                code: "layout-runtime-instance-identity-alias",
                severity: "error",
                message: "Layout runtime instance identity must use instanceId",
                details: {
                    path: "layout.children[0].runtime",
                    pluginId: "WorkspaceTabs",
                    instanceId: "workspaceTabs",
                    instanceName: "workspaceTabsAlias"
                }
            }, {
                code: "layout-normalization-failed",
                severity: "error",
                message: "layout.children[0].runtime instance identity must use instanceId",
                details: {
                    errorName: "Error"
                }
            }]
        });
    });

    it("rejects root layout runtime instanceName aliases", () => {
        let jsonObject = {
            layout: {
                runtime: {
                    pluginId: "RootFrame",
                    instanceName: "rootFrame"
                }
            }
        };

        expect(() => normalizeRuntimeLayoutConfig(jsonObject))
            .toThrow("layout.runtime instance identity must use instanceId");
        expect(() => createFrameEnvironmentDefinition(jsonObject))
            .toThrow("layout.runtime instance identity must use instanceId");
        expect(() => writeFrameLayoutConfig({}, {
            runtime: {
                pluginId: "RootFrame",
                instanceName: "rootFrame"
            }
        })).toThrow("layout.runtime instance identity must use instanceId");
        expect(diagnoseRuntimeLayoutConfig(jsonObject)).toMatchObject({
            healthy: false,
            issues: [
                {
                    code: "layout-runtime-instance-identity-alias",
                    severity: "error",
                    message: "Layout runtime instance identity must use instanceId",
                    details: {
                        path: "layout.runtime",
                        pluginId: "RootFrame",
                        instanceId: null,
                        instanceName: "rootFrame"
                    }
                },
                {
                    code: "layout-normalization-failed",
                    severity: "error",
                    message: "layout.runtime instance identity must use instanceId",
                    details: {
                        errorName: "Error"
                    }
                }
            ]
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
