// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import TabbedPaneTransportAdapter from "../../src/components/transport/TabbedPaneTransportAdapter.js";
import TabContentHost from "../../src/components/TabContentHost.js";
import TopBar from "../../src/components/TopBar.js";
import {
    TABBED_PANE_CLOSE_MODE_CLOSABLE,
    TABBED_PANE_CLOSE_MODE_LOCKED
} from "../../src/components/TabbedPaneCloseModes.js";
import {
    TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_FACT_FAMILY,
    TABBED_PANE_MOVE_TAB,
    TABBED_PANE_SELECT_TAB,
    TABBED_PANE_UPDATE_TAB
} from "../../src/components/TabbedPaneIntentNames.js";

function createComponentTestEnvironment(config) {
    let currentDefinition = config;
    let createdComponents = [];

    return {
        createdComponents,
        getDefinition() {
            return currentDefinition;
        },
        setDefinition(definition) {
            currentDefinition = definition;
        },
        withDefinition(definition, callback) {
            let previousDefinition = currentDefinition;
            currentDefinition = definition;
            try {
                callback();
            } finally {
                currentDefinition = previousDefinition;
            }
        },
        createComponent(componentType) {
            let component = new TopBar();
            component.setComponentConfigName(componentType);
            return component;
        },
        notifyComponentCreated(event) {
            createdComponents.push(event.getValue());
        }
    };
}

function createExternalPluginHostBus(plugin) {
    return {
        getPluginReferenceResolver() {
            return {
                resolve() {
                    return plugin;
                },
                getPresentation() {
                    return {
                        title: "Editor",
                        icon: null
                    };
                }
            };
        },
        getPluginDefinitionRegistry() {
            return {
                getDefinition() {
                    return {
                        pluginId: "SmokeEditor",
                        runtime: {
                            profile: "dom-bound"
                        }
                    };
                }
            };
        },
        getSender() {
            return {
                sendMessage() {
                    return true;
                }
            };
        }
    };
}

function createActiveContextObserver(handler = vi.fn(), {
    room = "workspace.inspector.tabs",
    scope = "exact"
} = {}) {
    return {
        getName() {
            return "ActiveContextObserver";
        },
        getInstanceId() {
            return "activeContextObserver";
        },
        getType() {
            return "system";
        },
        getTransportMessageDescriptors() {
            return {
                accept: {},
                publish: {},
                subscribe: {
                    [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: {
                        family: TABBED_PANE_FACT_FAMILY,
                        room: room,
                        scope: scope
                    }
                }
            };
        },
        getTransportHandlers() {
            return {
                accept: {},
                subscribe: {
                    [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: handler
                }
            };
        }
    };
}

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

    it("keeps workspace-host capability api outside the generic component", () => {
        let tabbedPane = new TabbedPane();
        tabbedPane.setRuntimeContract({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs",
            room: "workspace.host",
            capabilities: [{
                name: "workspace-host",
                scope: "global",
                room: "workspace.host"
            }]
        });

        expect(tabbedPane.getCapabilityDeclarations()).toEqual([{
            name: "workspace-host",
            scope: "global",
            room: "workspace.host"
        }]);
        expect(tabbedPane.getCapabilityApi("workspace-host")).toBe(null);
    });

    it("loads runtime identity from component environment config", () => {
        let tabbedPane = new TabbedPane();

        tabbedPane.buildFromEnvironment({
            getDefinition() {
                return {
                    runtime: {
                        pluginId: "TabbedPane",
                        instanceId: "inspectorTabs",
                        room: "workspace.inspector.tabs"
                    }
                };
            }
        });

        expect(tabbedPane.getRuntimeIdentity()).toEqual({
            pluginId: "TabbedPane",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        expect(tabbedPane.getCapabilityDeclarations()).toEqual([]);
        expect(tabbedPane.toConfig()).toMatchObject({
            component: "TabbedPane",
            runtime: {
                pluginId: "TabbedPane",
                instanceId: "inspectorTabs",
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
                        instanceId: "inspectorTabs",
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
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        expect(tabbedPane.getTransportMessageDescriptors()).toEqual({
            accept: {
                [TABBED_PANE_SELECT_TAB]: {
                    family: "command",
                    room: "workspace.inspector.tabs",
                    semantic: "semantic",
                    transient: false,
                    recordable: true,
                    replayable: true
                }
            },
            publish: {
                [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: {
                    family: TABBED_PANE_FACT_FAMILY,
                    room: "workspace.inspector.tabs",
                    semantic: "semantic",
                    transient: false
                }
            },
            subscribe: {}
        });
        expect(tabbedPane.getCapabilityDeclarations()).toEqual([]);
        expect(tabbedPane.getCapabilityApi("workspace-host")).toBe(null);
        expect(tabbedPane.toConfig()).toMatchObject({
            runtime: {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs",
                room: "workspace.inspector.tabs",
                capabilities: [],
                transport: {
                    accept: {
                        [TABBED_PANE_SELECT_TAB]: {
                            family: "command",
                            room: "workspace.inspector.tabs",
                            semantic: "semantic",
                            transient: false,
                            recordable: true,
                            replayable: true
                        }
                    },
                    publish: {
                        [TABBED_PANE_ACTIVE_CONTEXT_CHANGED]: {
                            family: TABBED_PANE_FACT_FAMILY,
                            room: "workspace.inspector.tabs",
                            semantic: "semantic",
                            transient: false
                        }
                    },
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

    it("detaches a context without unmounting hosted content", () => {
        let tabbedPane = new TabbedPane();
        let content = new TopBar();

        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            tooltip: "Alpha tab",
            content: content
        });

        let detached = tabbedPane.detachContext("ctx-a", {force: true});

        expect(detached).toMatchObject({
            contextId: "ctx-a",
            index: 0,
            descriptor: {
                contextId: "ctx-a",
                label: "Alpha",
                tooltip: "Alpha tab"
            }
        });
        expect(detached.content).toBe(content);
        expect(tabbedPane.hasContext("ctx-a")).toBe(false);
        expect(tabbedPane.getContextComponent("ctx-a")).toBe(null);
        expect(content.getParent()).toBe(tabbedPane);
    });

    it("keeps tab DOM identity separate from repeated context ids across tabbed panes", () => {
        let firstPane = new TabbedPane();
        let secondPane = new TabbedPane();

        firstPane.openContext({
            contextId: "notes",
            title: "Notes"
        });
        secondPane.openContext({
            contextId: "notes",
            title: "Notes"
        });

        let firstTab = firstPane.getTabContainer().getTabById("notes");
        let secondTab = secondPane.getTabContainer().getTabById("notes");
        expect(firstPane.getActiveContextId()).toBe("notes");
        expect(secondPane.getActiveContextId()).toBe("notes");
        expect(firstTab.getContextId()).toBe("notes");
        expect(secondTab.getContextId()).toBe("notes");
        expect(firstTab.getId()).not.toBe("notes");
        expect(secondTab.getId()).not.toBe("notes");
        expect(firstTab.getId()).not.toBe(secondTab.getId());
    });

    it("reuses an existing context instead of creating duplicate selected tab roots", () => {
        let tabbedPane = new TabbedPane();

        let first = tabbedPane.openContext({
            contextId: "notes",
            title: "Notes"
        });
        let second = tabbedPane.openContext({
            contextId: "notes",
            title: "Notes*"
        });

        let tabContainer = tabbedPane.getTabContainer();
        let descriptors = tabbedPane.getContextDescriptors();

        expect(first.contextId).toBe("notes");
        expect(second.contextId).toBe("notes");
        expect(first.index).toBe(0);
        expect(second.index).toBe(0);
        expect(tabContainer.countTabs()).toBe(1);
        expect(tabbedPane.getContextDescriptorById("notes")).toMatchObject({
            contextId: "notes",
            label: "Notes*",
            active: true
        });
        expect(descriptors.filter((descriptor) => descriptor.active === true)).toHaveLength(1);
    });

    it("requests context selection through semantic command when a sender is available", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];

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
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(tabbedPane.requestSelectContext({
            index: 0
        })).toBe(true);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-b");
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            head: "job",
            body: {
                name: TABBED_PANE_SELECT_TAB,
                family: "command",
                room: "workspace.inspector.tabs",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "InspectorTabs",
                        instanceId: "inspectorTabs"
                    },
                    contextId: "ctx-a"
                }
            }
        });
    });

    it("routes structural tab selection requests through the owning TabbedPane command path", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];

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
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(tabbedPane.getTabContainer().requestSelectTabById("ctx-a")).toBe(true);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-b");
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            body: {
                name: TABBED_PANE_SELECT_TAB,
                family: "command",
                room: "workspace.inspector.tabs",
                meta: {
                    target: {
                        pluginId: "InspectorTabs",
                        instanceId: "inspectorTabs"
                    },
                    contextId: "ctx-a"
                }
            }
        });
    });

    it("routes structural tab close requests through the owning TabbedPane command path", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];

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
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(tabbedPane.getTabContainer().requestCloseTabById("ctx-a")).toBe(true);
        expect(tabbedPane.hasContext("ctx-a")).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            body: {
                name: TABBED_PANE_CLOSE_TAB,
                family: "command",
                room: "workspace.inspector.tabs",
                meta: {
                    target: {
                        pluginId: "InspectorTabs",
                        instanceId: "inspectorTabs"
                    },
                    contextId: "ctx-a"
                }
            }
        });
    });

    it("applies close mode per TabbedPane instance and blocks user-facing closes", () => {
        let tabbedPane = new TabbedPane();

        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "Alpha"
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "Beta",
            closable: false,
            select: false
        });

        expect(tabbedPane.getCloseMode()).toBe(TABBED_PANE_CLOSE_MODE_CLOSABLE);
        expect(tabbedPane.isContextClosable("ctx-a")).toBe(true);
        expect(tabbedPane.isContextClosable("ctx-b")).toBe(false);

        expect(tabbedPane.setCloseMode(TABBED_PANE_CLOSE_MODE_LOCKED)).toBe(true);
        expect(tabbedPane.getContextDescriptors()).toMatchObject([
            {contextId: "ctx-a", closable: false},
            {contextId: "ctx-b", closable: false}
        ]);
        expect(tabbedPane.getContextDescriptors({effectiveClosable: false})).toMatchObject([
            {contextId: "ctx-a", closable: true},
            {contextId: "ctx-b", closable: false}
        ]);
        expect(tabbedPane.requestCloseContext("ctx-a")).toBe(false);
        expect(tabbedPane.closeContext("ctx-a")).toBe(false);
        expect(tabbedPane.hasContext("ctx-a")).toBe(true);

        expect(tabbedPane.closeContext("ctx-a", {force: true})).toBe(true);
        expect(tabbedPane.hasContext("ctx-a")).toBe(false);

        expect(tabbedPane.setCloseMode(TABBED_PANE_CLOSE_MODE_CLOSABLE)).toBe(true);
        expect(tabbedPane.isContextClosable("ctx-b")).toBe(false);
    });

    it("closes context groups through the public closable policy", () => {
        let createTabbedPane = () => {
            let tabbedPane = new TabbedPane();
            tabbedPane.openContext({
                contextId: "ctx-a",
                title: "Alpha",
                select: false
            });
            tabbedPane.openContext({
                contextId: "ctx-b",
                title: "Beta",
                dirty: true,
                select: false
            });
            tabbedPane.openContext({
                contextId: "ctx-c",
                title: "Charlie",
                closable: false,
                select: false
            });
            tabbedPane.openContext({
                contextId: "ctx-d",
                title: "Delta",
                contextData: {
                    readOnly: true
                },
                select: false
            });
            return tabbedPane;
        };

        let tabbedPane = createTabbedPane();
        expect(tabbedPane.requestCloseOtherContexts("ctx-b")).toBe(2);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-b",
            "ctx-c"
        ]);

        tabbedPane = createTabbedPane();
        expect(tabbedPane.requestCloseUnmodifiedContexts()).toBe(2);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-b",
            "ctx-c"
        ]);

        tabbedPane = createTabbedPane();
        expect(tabbedPane.requestCloseContextsLeftOf("ctx-d")).toBe(2);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-c",
            "ctx-d"
        ]);

        tabbedPane = createTabbedPane();
        expect(tabbedPane.requestCloseReadOnlyContexts()).toBe(1);
        expect(tabbedPane.hasContext("ctx-d")).toBe(false);
        expect(tabbedPane.hasContext("ctx-c")).toBe(true);

        tabbedPane = createTabbedPane();
        expect(tabbedPane.requestCloseGroupContexts()).toBe(3);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-c"
        ]);

        tabbedPane = createTabbedPane();
        tabbedPane.setCloseMode(TABBED_PANE_CLOSE_MODE_LOCKED);
        expect(tabbedPane.requestCloseGroupContexts()).toBe(0);
        expect(tabbedPane.requestCloseAllContexts()).toBe(0);
        expect(tabbedPane.getContextDescriptors()).toHaveLength(4);
    });

    it("publishes an active context changed fact after successful selection", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];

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
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(tabbedPane.selectContext("ctx-a")).toBe(true);
        expect(tabbedPane.selectContext("ctx-a")).toBe(false);
        expect(sent).toHaveLength(1);
        expect(sent[0].body).toMatchObject({
            name: TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
            family: TABBED_PANE_FACT_FAMILY,
            room: "workspace.inspector.tabs",
            semantic: "semantic",
            transient: false,
            meta: {
                contextId: "ctx-a",
                previousContextId: "ctx-b",
                context: {
                    contextId: "ctx-a",
                    label: "A",
                    active: true
                }
            }
        });
    });

    it("fans out active context facts to room subscribers", () => {
        let bus = new Bus();
        let tabbedPane = new TabbedPane();
        let observerHandler = vi.fn();
        let observer = createActiveContextObserver(observerHandler);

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
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });

        bus.registerPlugin(new TabbedPaneTransportAdapter(tabbedPane));
        bus.registerPlugin(observer);

        expect(tabbedPane.selectContext("ctx-a")).toBe(true);
        bus.getQueueTransport().flush();

        expect(observerHandler).toHaveBeenCalledTimes(1);
        expect(observerHandler.mock.calls[0][0]).toMatchObject({
            name: TABBED_PANE_ACTIVE_CONTEXT_CHANGED,
            family: TABBED_PANE_FACT_FAMILY,
            room: "workspace.inspector.tabs",
            meta: {
                contextId: "ctx-a",
                previousContextId: "ctx-b",
                source: {
                    pluginId: "InspectorTabs",
                    instanceId: "inspectorTabs"
                },
                context: {
                    contextId: "ctx-a",
                    label: "A",
                    active: true
                }
            }
        });
    });

    it("keeps runtime target authoritative when requesting a semantic command", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];

        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(tabbedPane.requestIntent(TABBED_PANE_SELECT_TAB, {
            target: {
                pluginId: "Wrong",
                instanceId: "wrong"
            },
            contextId: "ctx-a"
        })).toBe(true);
        expect(sent[0].body.meta).toMatchObject({
            target: {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            contextId: "ctx-a"
        });
    });

    it("requests context movement and update through semantic commands", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];

        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "A",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "B",
            select: false
        });
        tabbedPane.setRuntimeContract({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(tabbedPane.requestMoveContextToIndex("ctx-b", 0)).toBe(true);
        expect(tabbedPane.requestUpdateContext("ctx-a", {
            title: "A*"
        })).toBe(true);
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-a",
            "ctx-b"
        ]);
        expect(sent.map((message) => message.body.name)).toEqual([
            TABBED_PANE_MOVE_TAB,
            TABBED_PANE_UPDATE_TAB
        ]);
        expect(sent[0].body.meta).toMatchObject({
            target: {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            contextId: "ctx-b",
            toIndex: 0
        });
        expect(sent[1].body.meta).toMatchObject({
            target: {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs"
            },
            contextId: "ctx-a",
            patch: {
                title: "A*"
            }
        });
    });

    it("falls back to local context requests without a sender", () => {
        let tabbedPane = new TabbedPane();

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

        expect(tabbedPane.requestSelectContext("ctx-a")).toBe(true);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-a");
        expect(tabbedPane.requestSelectContext("ctx-a")).toBe(true);
        expect(tabbedPane.requestUpdateContext("ctx-a", {
            title: "A*"
        })).toBe(true);
        expect(tabbedPane.getContextDescriptorById("ctx-a")).toMatchObject({
            label: "A*"
        });
    });

    it("reads hosted content through the content host contract", () => {
        let tabbedPane = new TabbedPane();
        let contentHost = new TabContentHost();
        let content = new TopBar();

        tabbedPane.setContentHost(contentHost);
        tabbedPane.openContext({
            contextId: "ctx-a",
            content: content,
            select: true
        });

        let contentComponentsSpy = vi.spyOn(contentHost, "getContentComponents");

        expect(tabbedPane.getHostedContentComponents()).toEqual([content]);
        expect(contentComponentsSpy).toHaveBeenCalled();
        expect(contentHost.getComponents).toBeUndefined();
    });

    it("rejects content hosts without the content host contract", () => {
        let tabbedPane = new TabbedPane();

        expect(() => tabbedPane.setContentHost({
            sync() {
                return {};
            },
            getComponents() {
                return [];
            }
        })).toThrow("TabbedPane contentHost must implement the TabContentHost contract");
    });

    it("notifies active hosted content about layout after context reorder", () => {
        let tabbedPane = new TabbedPane();
        let content = new TopBar();

        content.notifyLayoutChanged = vi.fn(() => true);
        tabbedPane.setContentSwitchStrategy("active-mounted");
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "Editor",
            content: content
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "Preview",
            select: false
        });

        content.notifyLayoutChanged.mockClear();

        expect(tabbedPane.moveContextToIndex("ctx-a", 1)).toBe(true);
        expect(content.notifyLayoutChanged).toHaveBeenCalledTimes(1);
    });

    it("forwards layout notifications to the active hosted content", () => {
        let tabbedPane = new TabbedPane();
        let activeContent = new TopBar();
        let inactiveContent = new TopBar();

        activeContent.notifyLayoutChanged = vi.fn(() => true);
        inactiveContent.notifyLayoutChanged = vi.fn(() => true);
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "Editor",
            content: activeContent
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "Preview",
            content: inactiveContent,
            select: false
        });

        activeContent.notifyLayoutChanged.mockClear();
        inactiveContent.notifyLayoutChanged.mockClear();

        expect(tabbedPane.notifyLayoutChanged()).toBe(true);
        expect(activeContent.notifyLayoutChanged).toHaveBeenCalledTimes(1);
        expect(inactiveContent.notifyLayoutChanged).not.toHaveBeenCalled();
    });

    it("remounts dom-bound hosted content when active-mounted context is restored", () => {
        let plugin = {
            getName() {
                return "SmokeEditor";
            },
            getTitle() {
                return "Smoke editor";
            },
            getType() {
                return "visible";
            },
            getHtml() {
                return '<section data-smoke-role="editor-root"></section>';
            },
            init: vi.fn(),
            onEventListeners: vi.fn(),
            offEventListeners: vi.fn(),
            terminate: vi.fn()
        };
        let host = new ExternalPluginHost();
        let tabbedPane = new TabbedPane();
        let bus = createExternalPluginHostBus(plugin);

        tabbedPane.setBus(bus);
        host.setTarget({
            pluginId: "SmokeEditor",
            instanceId: "smokeEditor"
        });

        tabbedPane.setContentSwitchStrategy("active-mounted");
        tabbedPane.openContext({
            contextId: "ctx-editor",
            title: "Editor",
            content: host
        });
        tabbedPane.openContext({
            contextId: "ctx-other",
            title: "Other",
            select: false
        });

        document.body.append(tabbedPane.getHtml().get());
        tabbedPane.insertToDocument();

        plugin.onEventListeners.mockClear();
        plugin.offEventListeners.mockClear();

        expect(tabbedPane.selectContext("ctx-other")).toBe(true);
        expect(plugin.offEventListeners).toHaveBeenCalledTimes(1);
        expect(host.getParent()).toBe(null);

        expect(tabbedPane.selectContext("ctx-editor")).toBe(true);
        expect(plugin.onEventListeners).toHaveBeenCalledTimes(1);
        expect(host.getParent()).toBe(tabbedPane);
        expect(host.getHostedPluginElement()).toBeInstanceOf(HTMLElement);
        expect(host.getHostedPluginElement().isConnected).toBe(true);

        document.body.innerHTML = "";
    });

    it("keeps retained external host content bound while switching tab visibility", () => {
        let plugin = {
            getName() {
                return "SmokeEditor";
            },
            getTitle() {
                return "Smoke editor";
            },
            getType() {
                return "visible";
            },
            getHtml() {
                return '<section data-smoke-role="editor-root"></section>';
            },
            init: vi.fn(),
            onEventListeners: vi.fn(),
            offEventListeners: vi.fn(),
            componentHidden: vi.fn(),
            componentVisible: vi.fn(),
            terminate: vi.fn()
        };
        let host = new ExternalPluginHost();
        let otherContent = new TopBar();
        let tabbedPane = new TabbedPane();
        let bus = createExternalPluginHostBus(plugin);

        tabbedPane.setBus(bus);
        host.setHiddenBindingMode("keep-bound");
        host.setTarget({
            pluginId: "SmokeEditor",
            instanceId: "smokeEditor"
        });

        tabbedPane.setContentSwitchStrategy("retain-mounted");
        tabbedPane.openContext({
            contextId: "ctx-editor",
            title: "Editor",
            content: host
        });
        tabbedPane.openContext({
            contextId: "ctx-other",
            title: "Other",
            content: otherContent,
            select: false
        });

        document.body.append(tabbedPane.getHtml().get());
        tabbedPane.insertToDocument();

        let hostedContainer = host.getChildComponents()[0];
        expect(hostedContainer.getParent()).toBe(host);
        expect(hostedContainer.isVisible()).toBe(true);
        expect(plugin.init).toHaveBeenCalledTimes(1);

        plugin.onEventListeners.mockClear();
        plugin.offEventListeners.mockClear();
        plugin.componentHidden.mockClear();
        plugin.componentVisible.mockClear();

        expect(tabbedPane.selectContext("ctx-other")).toBe(true);
        expect(host.getParent()).toBe(tabbedPane);
        expect(host.isVisible()).toBe(false);
        expect(host.getChildComponents()[0]).toBe(hostedContainer);
        expect(hostedContainer.isVisible()).toBe(false);
        expect(plugin.componentHidden).toHaveBeenCalledTimes(1);
        expect(plugin.offEventListeners).not.toHaveBeenCalled();
        expect(plugin.terminate).not.toHaveBeenCalled();

        expect(tabbedPane.selectContext("ctx-editor")).toBe(true);
        expect(host.getParent()).toBe(tabbedPane);
        expect(host.isVisible()).toBe(true);
        expect(host.getChildComponents()[0]).toBe(hostedContainer);
        expect(hostedContainer.isVisible()).toBe(true);
        expect(plugin.init).toHaveBeenCalledTimes(1);
        expect(plugin.componentVisible).toHaveBeenCalledTimes(1);
        expect(plugin.onEventListeners).not.toHaveBeenCalled();
        expect(plugin.offEventListeners).not.toHaveBeenCalled();
        expect(plugin.terminate).not.toHaveBeenCalled();

        document.body.innerHTML = "";
    });

    it("remounts retained hosted content into its workspace role when the dom node was displaced", () => {
        let tabbedPane = new TabbedPane();
        let content = new TopBar();

        tabbedPane.setContentSwitchStrategy("retain-mounted");
        tabbedPane.openContext({
            contextId: "ctx-editor",
            title: "Editor",
            content: content
        });
        tabbedPane.openContext({
            contextId: "ctx-preview",
            title: "Preview",
            select: false
        });

        document.body.append(tabbedPane.getHtml().get());
        tabbedPane.insertToDocument();

        let root = tabbedPane.getHtml().get();
        let workspace = root.querySelector("[data-ym-role=\"workspace-container\"]");
        let contentElement = content.getHtml().get();
        let displacedHost = document.createElement("section");
        document.body.append(displacedHost);
        displacedHost.append(contentElement);

        expect(content.getParent()).toBe(tabbedPane);
        expect(contentElement.parentNode).toBe(displacedHost);

        expect(tabbedPane.syncContentHost()).toBe(true);

        expect(content.getParent()).toBe(tabbedPane);
        expect(contentElement.parentNode).toBe(workspace);
        expect(workspace.querySelectorAll("#" + content.getId())).toHaveLength(1);

        document.body.innerHTML = "";
    });

    it("roundtrips context state without serializing tab container children", () => {
        let tabbedPane = new TabbedPane();
        let content = new TopBar();

        content.setComponentConfigName("InspectorPane");
        content.setRuntimeContract({
            pluginId: "InspectorPane",
            instanceId: "rightInspectorPane",
            room: "workspace.inspector"
        });
        tabbedPane.setContentSwitchStrategy("active-mounted");
        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "Inspector",
            icon: "<svg>i</svg>",
            closable: false,
            dirty: true,
            tooltip: "Inspector context",
            contextData: {
                source: "layout"
            },
            content: content,
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "Preview",
            select: true
        });
        tabbedPane.addDisabledContextIds(["ctx-a"]);

        let config = tabbedPane.toConfig();

        expect(config.children).toBeUndefined();
        expect(config.state).toEqual({
            contentSwitchStrategy: "active-mounted",
            contexts: [{
                contextId: "ctx-a",
                title: "Inspector",
                icon: "<svg>i</svg>",
                closable: false,
                dirty: true,
                tooltip: "Inspector context",
                contextData: {
                    source: "layout"
                },
                content: {
                    component: "InspectorPane",
                    runtime: {
                        pluginId: "InspectorPane",
                        instanceId: "rightInspectorPane",
                        room: "workspace.inspector"
                    }
                }
            }, {
                contextId: "ctx-b",
                title: "Preview"
            }],
            activeContextId: "ctx-b",
            disabledContextIds: ["ctx-a"]
        });

        let restored = new TabbedPane();
        let environment = createComponentTestEnvironment(config);

        restored.buildFromEnvironment(environment);

        expect(restored.getContentSwitchStrategy()).toBe("active-mounted");
        expect(restored.getContextDescriptors()).toEqual([{
            contextId: "ctx-a",
            label: "Inspector",
            icon: "<svg>i</svg>",
            active: false,
            disabled: true,
            closable: false,
            dirty: true,
            tooltip: "Inspector context",
            contextData: {
                source: "layout"
            }
        }, {
            contextId: "ctx-b",
            label: "Preview",
            icon: null,
            active: true,
            disabled: false,
            closable: true,
            dirty: false,
            tooltip: "Preview",
            contextData: {}
        }]);
        expect(restored.getActiveContextId()).toBe("ctx-b");
        expect(restored.getDisabledContextIds()).toEqual(["ctx-a"]);
        expect(restored.getContextComponent("ctx-a")).toBeInstanceOf(TopBar);
        expect(restored.getContextComponent("ctx-a").getComponentConfigName()).toBe("InspectorPane");
        expect(restored.getContextComponent("ctx-a").getRuntimeIdentity()).toEqual({
            pluginId: "InspectorPane",
            instanceId: "rightInspectorPane",
            room: "workspace.inspector"
        });
        expect(environment.createdComponents).toHaveLength(1);
    });

    it("roundtrips close mode as pane policy instead of serializing every tab as not closable", () => {
        let tabbedPane = new TabbedPane();

        tabbedPane.openContext({
            contextId: "ctx-a",
            title: "Alpha"
        });
        tabbedPane.openContext({
            contextId: "ctx-b",
            title: "Beta",
            select: false
        });
        tabbedPane.setCloseMode(TABBED_PANE_CLOSE_MODE_LOCKED);

        let config = tabbedPane.toConfig();

        expect(config.state).toMatchObject({
            closeMode: TABBED_PANE_CLOSE_MODE_LOCKED,
            contexts: [{
                contextId: "ctx-a",
                title: "Alpha"
            }, {
                contextId: "ctx-b",
                title: "Beta"
            }]
        });
        expect(config.state.contexts[0].closable).toBeUndefined();
        expect(config.state.contexts[1].closable).toBeUndefined();

        let restored = new TabbedPane();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getCloseMode()).toBe(TABBED_PANE_CLOSE_MODE_LOCKED);
        expect(restored.getContextDescriptors().map((descriptor) => descriptor.closable)).toEqual([
            false,
            false
        ]);
        expect(restored.getContextDescriptors({effectiveClosable: false}).map((descriptor) => descriptor.closable)).toEqual([
            true,
            true
        ]);
    });
});
