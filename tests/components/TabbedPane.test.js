// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import TabbedPane from "../../src/components/TabbedPane.js";
import {
    WORKSPACE_HOST_CAPABILITY,
    WORKSPACE_HOST_CAPABILITY_DECLARATION
} from "../../src/planning/WorkspaceCapabilityNames.js";
import {TABBED_PANE_SELECT_TAB} from "../../src/components/TabbedPaneIntentNames.js";

describe("TabbedPane", () => {

    it("exposes tab header control capability through context api", () => {
        let tabbedPane = new TabbedPane();
        let controls = [{id: "control-a"}];

        vi.spyOn(tabbedPane, "setContextHeaderControls").mockReturnValue(true);
        vi.spyOn(tabbedPane, "clearContextHeaderControls").mockReturnValue(true);
        vi.spyOn(tabbedPane, "getContextHeaderControls").mockReturnValue(controls);

        let api = tabbedPane.getContextApi("ctx-a");

        expect(api.setHeaderControls(controls)).toBe(true);
        expect(tabbedPane.setContextHeaderControls).toHaveBeenCalledWith("ctx-a", controls);

        expect(api.clearHeaderControls()).toBe(true);
        expect(tabbedPane.clearContextHeaderControls).toHaveBeenCalledWith("ctx-a");

        expect(api.getHeaderControls()).toEqual(controls);
        expect(tabbedPane.getContextHeaderControls).toHaveBeenCalledWith("ctx-a");
    });

    it("declares and exposes the workspace-host capability through a narrow api", () => {
        let tabbedPane = new TabbedPane();
        let contextComponent = {id: "component-a"};
        let contextApi = {id: "context-api-a"};
        tabbedPane.setRuntimeContract({
            pluginId: "WorkspaceTabs",
            instanceName: "workspaceTabs",
            room: "workspace.host",
            capabilities: [WORKSPACE_HOST_CAPABILITY_DECLARATION]
        });

        vi.spyOn(tabbedPane, "openContext").mockReturnValue({
            index: 0,
            contextId: "ctx-a"
        });
        vi.spyOn(tabbedPane, "getContextDescriptors").mockReturnValue([{
            contextId: "ctx-a"
        }]);
        vi.spyOn(tabbedPane, "getContextComponent").mockReturnValue(contextComponent);
        vi.spyOn(tabbedPane, "getContextApi").mockReturnValue(contextApi);

        expect(tabbedPane.getCapabilityDeclarations()).toEqual([WORKSPACE_HOST_CAPABILITY_DECLARATION]);

        let api = tabbedPane.getCapabilityApi(WORKSPACE_HOST_CAPABILITY);
        expect(api).toBeTruthy();
        expect(api.openContext({
            title: "A"
        })).toEqual({
            index: 0,
            contextId: "ctx-a"
        });
        expect(api.getContextDescriptors()).toEqual([{
            contextId: "ctx-a"
        }]);
        expect(api.getContextComponent("ctx-a")).toBe(contextComponent);
        expect(api.getContextApi("ctx-a")).toBe(contextApi);
        expect(tabbedPane.openContext).toHaveBeenCalledWith({
            title: "A"
        });
        expect(tabbedPane.getCapabilityApi("unknown-capability")).toBe(null);
    });

    it("loads runtime identity from component environment config", () => {
        let tabbedPane = new TabbedPane();

        tabbedPane.buildFromEnvironment({
            getDefinition() {
                return {
                    runtime: {
                        pluginId: "TabbedPane",
                        instanceName: "inspectorTabs",
                        room: "workspace.inspector.tabs"
                    }
                };
            }
        });

        expect(tabbedPane.getRuntimeIdentity()).toEqual({
            pluginId: "TabbedPane",
            instanceName: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        expect(tabbedPane.getCapabilityDeclarations()).toEqual([]);
        expect(tabbedPane.toConfig()).toMatchObject({
            component: "TabbedPane",
            runtime: {
                pluginId: "TabbedPane",
                instanceName: "inspectorTabs",
                room: "workspace.inspector.tabs"
            }
        });
    });

    it("uses a configured runtime contract without inheriting workspace defaults", () => {
        let tabbedPane = new TabbedPane();

        tabbedPane.buildFromEnvironment({
            getDefinition() {
                return {
                    runtime: {
                        pluginId: "InspectorTabs",
                        instanceName: "inspectorTabs",
                        room: "workspace.inspector.tabs",
                        transport: {
                            accept: {
                                [TABBED_PANE_SELECT_TAB]: {
                                    family: "command"
                                }
                            },
                            publish: {},
                            subscribe: {}
                        },
                        capabilities: []
                    }
                };
            }
        });

        expect(tabbedPane.getRuntimeIdentity()).toEqual({
            pluginId: "InspectorTabs",
            instanceName: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        expect(tabbedPane.getTransportMessageDescriptors()).toEqual({
            accept: {
                [TABBED_PANE_SELECT_TAB]: {
                    family: "command",
                    room: "workspace.inspector.tabs"
                }
            },
            publish: {},
            subscribe: {}
        });
        expect(tabbedPane.getCapabilityDeclarations()).toEqual([]);
        expect(tabbedPane.getCapabilityApi(WORKSPACE_HOST_CAPABILITY)).toBe(null);
        expect(tabbedPane.toConfig()).toMatchObject({
            runtime: {
                pluginId: "InspectorTabs",
                instanceName: "inspectorTabs",
                room: "workspace.inspector.tabs",
                capabilities: [],
                transport: {
                    accept: {
                        [TABBED_PANE_SELECT_TAB]: {
                            family: "command",
                            room: "workspace.inspector.tabs"
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });
    });

    it("resolves public context references without exposing child tab internals", () => {
        let tabbedPane = new TabbedPane();
        let first = tabbedPane.openContext({
            contextId: "ctx-a",
            title: "A",
            select: false
        });
        let second = tabbedPane.openContext({
            contextId: "ctx-b",
            title: "B",
            select: false
        });

        expect(first.contextId).toBe("ctx-a");
        expect(second.contextId).toBe("ctx-b");
        expect(tabbedPane.getContextIdAt(0)).toBe("ctx-a");
        expect(tabbedPane.getContextIdAt(1)).toBe("ctx-b");
        expect(tabbedPane.getContextDescriptorAt(1)).toMatchObject({
            contextId: "ctx-b",
            label: "B"
        });
        expect(tabbedPane.resolveContextId("ctx-a")).toBe("ctx-a");
        expect(tabbedPane.resolveContextId(1)).toBe("ctx-b");
        expect(tabbedPane.resolveContextId({
            index: 0
        })).toBe("ctx-a");
        expect(tabbedPane.resolveContextId({
            tabId: "ctx-b"
        })).toBe("ctx-b");
        expect(tabbedPane.resolveContextId({
            contextId: "ctx-a"
        })).toBe("ctx-a");
        expect(tabbedPane.resolveContextId({
            id: "ctx-b"
        })).toBe("ctx-b");
        expect(tabbedPane.resolveContextId({
            index: 99
        })).toBe(null);
    });
});
