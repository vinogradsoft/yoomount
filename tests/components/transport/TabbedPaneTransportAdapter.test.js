// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../../src/bus/BusRouter.js";
import TabbedPane from "../../../src/components/TabbedPane.js";
import TabbedPaneTransportAdapter from "../../../src/components/transport/TabbedPaneTransportAdapter.js";
import {
    TABBED_PANE_INTENT_FAMILY,
    TABBED_PANE_INTENT_ROOM,
    resolveTabbedPaneIntentDescriptor,
    TABBED_PANE_SELECT_TAB
} from "../../../src/components/TabbedPaneIntentNames.js";

describe("TabbedPaneTransportAdapter", () => {

    it("keeps tab intent descriptors generic until runtime assigns a room", () => {
        expect(TABBED_PANE_INTENT_ROOM).toBe(null);
        expect(resolveTabbedPaneIntentDescriptor(TABBED_PANE_SELECT_TAB)).toEqual({
            family: TABBED_PANE_INTENT_FAMILY
        });
    });

    it("translates transport select intent into semantic workspace selection", () => {
        let tabbedPane = new TabbedPane();
        let adapter = new TabbedPaneTransportAdapter(tabbedPane);
        vi.spyOn(tabbedPane, "selectContext").mockReturnValue(true);

        let handled = adapter.getTransportHandlers().accept[TABBED_PANE_SELECT_TAB]({
            meta: {
                contextId: "ctx-a"
            }
        });

        expect(handled).toBe(true);
        expect(tabbedPane.selectContext).toHaveBeenCalledWith("ctx-a");
    });

    it("uses runtime identity and room to route several tabbed panes independently", () => {
        let inspector = new TabbedPane();
        let workspace = new TabbedPane();
        inspector.setRuntimeContract({
            instanceName: "inspectorTabs",
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {
                        family: TABBED_PANE_INTENT_FAMILY
                    }
                }
            }
        });
        workspace.setRuntimeContract({
            instanceName: "workspaceTabs",
            room: "workspace.host",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {
                        family: TABBED_PANE_INTENT_FAMILY
                    }
                }
            }
        });
        let inspectorAdapter = new TabbedPaneTransportAdapter(inspector);
        let workspaceAdapter = new TabbedPaneTransportAdapter(workspace);
        let router = new BusRouter();

        vi.spyOn(inspector, "selectContext").mockReturnValue(true);
        vi.spyOn(workspace, "selectContext").mockReturnValue(true);
        router.registerPlugin(inspectorAdapter);
        router.registerPlugin(workspaceAdapter);

        expect(inspectorAdapter.getPluginId()).toBe("TabbedPane");
        expect(inspectorAdapter.getName()).toBe("inspectorTabs");
        expect(inspectorAdapter.getInstanceId()).toBe("inspectorTabs");
        expect(inspectorAdapter.getTransportMessageDescriptors().accept[TABBED_PANE_SELECT_TAB]).toMatchObject({
            family: TABBED_PANE_INTENT_FAMILY,
            room: "workspace.inspector.tabs"
        });

        router.dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: TABBED_PANE_INTENT_FAMILY,
            room: "workspace.inspector.tabs",
            meta: {
                contextId: "ctx-inspector"
            }
        });
        router.dispatch({
            name: TABBED_PANE_SELECT_TAB,
            family: TABBED_PANE_INTENT_FAMILY,
            room: "workspace.host",
            meta: {
                contextId: "ctx-workspace"
            }
        });

        expect(inspector.selectContext).toHaveBeenCalledTimes(1);
        expect(inspector.selectContext).toHaveBeenCalledWith("ctx-inspector");
        expect(workspace.selectContext).toHaveBeenCalledTimes(1);
        expect(workspace.selectContext).toHaveBeenCalledWith("ctx-workspace");
    });

    it("uses the component runtime transport contract instead of hardcoded tab intents", () => {
        let tabbedPane = new TabbedPane();
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceName: "inspectorTabs",
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    INSPECTOR_SELECT: {
                        family: "command"
                    }
                },
                publish: {
                    INSPECTOR_SELECTED: {
                        family: "event"
                    }
                },
                subscribe: {
                    WORKSPACE_CHANGED: {
                        family: "event",
                        room: null
                    }
                }
            },
            capabilities: []
        });
        let adapter = new TabbedPaneTransportAdapter(tabbedPane);

        expect(adapter.getPluginId()).toBe("InspectorTabs");
        expect(adapter.getName()).toBe("inspectorTabs");
        expect(adapter.getTransportMessageDescriptors()).toEqual({
            accept: {
                INSPECTOR_SELECT: {
                    family: "command",
                    room: "workspace.inspector.tabs"
                }
            },
            publish: {
                INSPECTOR_SELECTED: {
                    family: "event",
                    room: "workspace.inspector.tabs"
                }
            },
            subscribe: {
                WORKSPACE_CHANGED: {
                    family: "event"
                }
            }
        });
        expect(adapter.getCapabilityDeclarations()).toEqual([]);
    });

});
