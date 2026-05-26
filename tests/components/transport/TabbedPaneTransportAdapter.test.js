// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../../src/bus/BusRouter.js";
import TabbedPane from "../../../src/components/TabbedPane.js";
import TabbedPaneTransportAdapter from "../../../src/components/transport/TabbedPaneTransportAdapter.js";
import {
    WORKSPACE_HOST_CAPABILITY,
    WORKSPACE_HOST_CAPABILITY_DECLARATION
} from "../../../src/planning/WorkspaceCapabilityNames.js";
import {
    TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
    TABBED_PANE_FACT_FAMILY,
    TABBED_PANE_INTENT_FAMILY,
    TABBED_PANE_INTENT_ROOM,
    resolveTabbedPaneFactDescriptor,
    resolveTabbedPaneIntentDescriptor,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB
} from "../../../src/components/TabbedPaneIntentNames.js";

describe("TabbedPaneTransportAdapter", () => {

    it("keeps tab intent descriptors generic until runtime assigns a room", () => {
        expect(TABBED_PANE_INTENT_ROOM).toBe(null);
        expect(resolveTabbedPaneIntentDescriptor(TABBED_PANE_SELECT_TAB)).toEqual({
            family: TABBED_PANE_INTENT_FAMILY,
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(resolveTabbedPaneFactDescriptor(TABBED_PANE_ACTIVE_CONTEXT_CHANGED)).toEqual({
            family: TABBED_PANE_FACT_FAMILY,
            semantic: "semantic",
            transient: false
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

        expect(adapter.getTransportHandlers().accept[TABBED_PANE_SELECT_TAB]({
            payload: {
                contextId: "ctx-b"
            }
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[TABBED_PANE_SELECT_TAB]({
            contextId: "ctx-b"
        })).toBe(false);
        expect(tabbedPane.selectContext).toHaveBeenCalledTimes(1);
    });

    it("moves tabs through source/target ids without inspecting child components", () => {
        let component = {
            addComponentChangeListener() {
            },
            addDocumentChangedListener() {
            },
            moveContext: vi.fn(() => true),
            getTabContainer() {
                throw new Error("adapter must not inspect child tab container");
            }
        };
        let adapter = new TabbedPaneTransportAdapter(component);

        let handled = adapter.getTransportHandlers().accept[TABBED_PANE_MOVE_TAB]({
            meta: {
                sourceTabId: "ctx-a",
                targetTabId: "ctx-b",
                position: "after"
            }
        });

        expect(handled).toBe(true);
        expect(component.moveContext).toHaveBeenCalledWith("ctx-a", "ctx-b", "after");
    });

    it("rejects legacy indexed move tab aliases", () => {
        let component = {
            addComponentChangeListener() {
            },
            addDocumentChangedListener() {
            },
            resolveContextId: vi.fn((reference) => {
                if (reference != null && reference.contextId === "ctx-a") {
                    return "ctx-a";
                }
                if (reference != null && reference.contextId === "ctx-b") {
                    return "ctx-b";
                }
                return null;
            }),
            moveContext: vi.fn(() => true),
            moveContextToIndex: vi.fn(() => true)
        };
        let adapter = new TabbedPaneTransportAdapter(component);
        let handler = adapter.getTransportHandlers().accept[TABBED_PANE_MOVE_TAB];

        expect(handler({
            meta: {
                fromIndex: 0,
                toIndex: 1,
                position: "after"
            }
        })).toBe(false);
        expect(component.moveContext).not.toHaveBeenCalled();
        expect(component.moveContextToIndex).not.toHaveBeenCalled();
    });

    it("moves a resolved context to an explicit index through the TabbedPane root api", () => {
        let component = {
            addComponentChangeListener() {
            },
            addDocumentChangedListener() {
            },
            resolveContextId: vi.fn((reference) => {
                return reference != null && reference.contextId === "ctx-b" ? "ctx-b" : null;
            }),
            moveContextToIndex: vi.fn(() => true)
        };
        let adapter = new TabbedPaneTransportAdapter(component);

        let handled = adapter.getTransportHandlers().accept[TABBED_PANE_MOVE_TAB]({
            meta: {
                contextId: "ctx-b",
                toIndex: 0
            }
        });

        expect(handled).toBe(true);
        expect(component.resolveContextId).toHaveBeenCalledWith({
            contextId: "ctx-b",
            toIndex: 0
        });
        expect(component.moveContextToIndex).toHaveBeenCalledWith("ctx-b", 0);
    });

    it("uses runtime identity and room to route several tabbed panes independently", () => {
        let inspector = new TabbedPane();
        let workspace = new TabbedPane();
        inspector.setRuntimeContract({
            instanceId: "inspectorTabs",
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
            instanceId: "workspaceTabs",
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
            room: "workspace.inspector.tabs",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(inspectorAdapter.getTransportMessageDescriptors().publish[TABBED_PANE_ACTIVE_CONTEXT_CHANGED]).toMatchObject({
            family: TABBED_PANE_FACT_FAMILY,
            room: "workspace.inspector.tabs",
            semantic: "semantic",
            transient: false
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

    it("publishes active-context facts in the tabbed pane room for subscribers", () => {
        let tabbedPane = new TabbedPane();
        let sender = {
            sendMessage: vi.fn()
        };
        let subscriberHandler = vi.fn();
        let subscriber = {
            getName() {
                return "InspectorEditor";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {},
                    publish: {},
                    subscribe: {
                        [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: {
                            family: TABBED_PANE_FACT_FAMILY,
                            room: "workspace.inspector.tabs"
                        }
                    }
                };
            },
            getTransportHandlers() {
                return {
                    accept: {},
                    subscribe: {
                        [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: subscriberHandler
                    }
                };
            }
        };
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs",
            transport: {
                accept: {
                    [TABBED_PANE_SELECT_TAB]: {
                        family: TABBED_PANE_INTENT_FAMILY
                    }
                },
                publish: {},
                subscribe: {}
            }
        });
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "A",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "B",
            select: true
        });
        let adapter = new TabbedPaneTransportAdapter(tabbedPane);
        let router = new BusRouter();

        router.setSender(sender);
        router.registerPlugin(adapter);
        router.subscribeDeclaredMessages(subscriber);

        expect(tabbedPane.selectContext("ctx-a")).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledTimes(1);
        expect(sender.sendMessage.mock.calls[0][0].body).toMatchObject({
            name: TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
            family: TABBED_PANE_FACT_FAMILY,
            room: "workspace.inspector.tabs",
            meta: {
                source: {
                    pluginId: "InspectorTabs",
                    instanceId: "inspectorTabs"
                },
                contextId: "ctx-a",
                previousContextId: "ctx-b"
            }
        });

        router.dispatch(sender.sendMessage.mock.calls[0][0]);

        expect(subscriberHandler).toHaveBeenCalledTimes(1);
        expect(subscriberHandler.mock.calls[0][0].body.meta.contextId).toBe("ctx-a");
    });

    it("uses the component runtime transport contract instead of hardcoded tab intents", () => {
        let tabbedPane = new TabbedPane();
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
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
                [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: {
                    family: TABBED_PANE_FACT_FAMILY,
                    room: "workspace.inspector.tabs",
                    semantic: "semantic",
                    transient: false
                },
                INSPECTOR_SELECTED: {
                    family: "event",
                    room: "workspace.inspector.tabs"
                }
            },
            subscribe: {
                WORKSPACE_CHANGED: {
                    family: "event",
                    scope: "exact"
                }
            }
        });
        expect(adapter.getCapabilityDeclarations()).toEqual([]);
    });

    it("exposes workspace-host capability through the runtime adapter contribution", () => {
        let tabbedPane = new TabbedPane();
        let adapter = new TabbedPaneTransportAdapter(tabbedPane);
        let contextComponent = {id: "component-a"};
        let contextApi = {id: "context-api-a"};
        tabbedPane.setRuntimeContract({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs",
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

        expect(adapter.getCapabilityDeclarations()).toEqual([WORKSPACE_HOST_CAPABILITY_DECLARATION]);

        let api = adapter.getCapabilityApi(WORKSPACE_HOST_CAPABILITY);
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
        expect(adapter.getCapabilityApi("unknown-capability")).toBe(null);
    });

});
