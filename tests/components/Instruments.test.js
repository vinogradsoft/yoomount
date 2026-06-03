// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Instruments from "../../src/components/Instruments.js";
import TopBar from "../../src/components/TopBar.js";
import InstrumentsTransportAdapter from "../../src/components/transport/InstrumentsTransportAdapter.js";
import {INSTRUMENTS_TOGGLE_PLUGIN} from "../../src/bus/PlatformUiMessageNames.js";
import {
    INSTRUMENTS_INTENT_FAMILY,
    INSTRUMENTS_INTENT_ROOM,
    INSTRUMENTS_MOVE_ITEM,
    INSTRUMENTS_SELECT_ITEM,
    resolveInstrumentsIntentDescriptor
} from "../../src/components/InstrumentsIntentNames.js";
import {MODAL_DIALOG_OPEN} from "../../src/components/ModalDialogIntentNames.js";

function createComponentTestEnvironment(config) {
    let currentDefinition = config;

    return {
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
        notifyComponentCreated() {
            return true;
        }
    };
}

describe("Instruments", () => {

    it("declares item operations as generic semantic commands", () => {
        expect(INSTRUMENTS_INTENT_ROOM).toBe(null);
        expect(resolveInstrumentsIntentDescriptor(INSTRUMENTS_SELECT_ITEM)).toEqual({
            family: INSTRUMENTS_INTENT_FAMILY,
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(resolveInstrumentsIntentDescriptor(INSTRUMENTS_MOVE_ITEM)).toEqual({
            family: INSTRUMENTS_INTENT_FAMILY,
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });

        let adapter = new InstrumentsTransportAdapter(new Instruments());
        expect(adapter.getTransportMessageDescriptors().accept[INSTRUMENTS_SELECT_ITEM]).toMatchObject({
            family: "command",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(adapter.getTransportMessageDescriptors().accept[INSTRUMENTS_MOVE_ITEM]).toMatchObject({
            family: "command",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
    });

    it("activates deferred tool plugins and binds the live plugin after register complete", () => {
        let livePlugin = {
            getName() {
                return "LazyTool";
            },
            getHtml() {
                return "<div>Lazy Tool</div>";
            }
        };
        let resolver = {
            resolve: vi.fn((pluginName, options = {}) => options.activateDeferred === true ? null : livePlugin)
        };
        let instruments = new Instruments();
        instruments.bus = {
            getPluginReferenceResolver() {
                return resolver;
            },
            getSender() {
                return {
                    sendMessage() {
                        return true;
                    }
                };
            }
        };

        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "LazyTool",
                instanceId: null
            }
        });

        expect(instruments.getActivePluginBindingDescriptor()).toMatchObject({
            itemId: "tool-a",
            target: {
                pluginId: "LazyTool",
                instanceId: null
            },
            bound: false,
            pluginName: null,
            runtimeProfile: null
        });

        instruments.handlePluginRegistered("LazyTool");

        expect(instruments.getActivePluginBindingDescriptor()).toMatchObject({
            itemId: "tool-a",
            target: {
                pluginId: "LazyTool",
                instanceId: null
            },
            bound: true,
            pluginName: "LazyTool",
            runtimeProfile: "panel-docked"
        });
        expect(resolver.resolve).toHaveBeenNthCalledWith(1, {
            pluginId: "LazyTool",
            instanceId: null
        }, {
            activateDeferred: true
        });
        expect(resolver.resolve).toHaveBeenNthCalledWith(2, {
            pluginId: "LazyTool",
            instanceId: null
        }, {
            activateDeferred: false
        });
    });

    it("keeps repeated plugin ids separated by instance target in model items", () => {
        let instruments = new Instruments();

        expect(instruments.togglePlugin({
            pluginId: "InspectorTool",
            instanceId: "leftInspectorTool"
        })).toBe(true);
        expect(instruments.togglePlugin({
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        })).toBe(true);

        expect(instruments.getItemDescriptors()).toHaveLength(2);
        expect(instruments.getItemDescriptorByPluginRef({
            pluginId: "InspectorTool",
            instanceId: "leftInspectorTool"
        })).toMatchObject({
            name: "InspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "leftInspectorTool"
            }
        });
        expect(instruments.getItemDescriptorByPluginRef({
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        })).toMatchObject({
            name: "InspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        });

        expect(instruments.togglePlugin({
            pluginId: "InspectorTool",
            instanceId: "leftInspectorTool"
        })).toBe(true);
        expect(instruments.getItemDescriptors()).toHaveLength(1);
        expect(instruments.getItemDescriptorByPluginRef({
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        })).not.toBe(null);
    });

    it("returns cloned item descriptors without exposing model item mutation", () => {
        let instruments = new Instruments();

        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: "alphaTool"
            }
        });

        let descriptor = instruments.getItemDescriptors()[0];
        descriptor.target.instanceId = "changed";

        expect(instruments.getItemDescriptorById("tool-a").target).toEqual({
            pluginId: "Alpha",
            instanceId: "alphaTool"
        });
    });

    it("passes placement target payloads through the transport adapter", () => {
        let instruments = new Instruments();
        let adapter = new InstrumentsTransportAdapter(instruments);
        let target = {
            pluginId: "InspectorTool",
            instanceId: "rightInspectorTool"
        };
        vi.spyOn(instruments, "togglePlugin").mockReturnValue(true);

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_TOGGLE_PLUGIN]({
            meta: {
                target: target,
                placementArea: "instruments"
            }
        })).toBe(true);
        expect(instruments.togglePlugin).toHaveBeenCalledWith(target);

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_TOGGLE_PLUGIN]({
            meta: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool",
                placementArea: "instruments"
            }
        })).toBe(false);
        expect(instruments.togglePlugin).toHaveBeenCalledTimes(1);
    });

    it("selects items through the transport adapter root api", () => {
        let instruments = new Instruments();
        let adapter = new InstrumentsTransportAdapter(instruments);

        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        }]);

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_SELECT_ITEM]({
            meta: {
                itemId: "tool-b"
            }
        })).toBe(true);
        expect(instruments.getSelectedItemId()).toBe("tool-b");

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_SELECT_ITEM]({
            meta: {
                itemId: "tool-missing"
            }
        })).toBe(false);
        expect(instruments.getSelectedItemId()).toBe("tool-b");

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_SELECT_ITEM]({
            payload: {
                itemId: "tool-a"
            }
        })).toBe(false);
        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_SELECT_ITEM]({
            itemId: "tool-a"
        })).toBe(false);
        expect(instruments.getSelectedItemId()).toBe("tool-b");
    });

    it("moves items through the transport adapter root api", () => {
        let instruments = new Instruments();
        let adapter = new InstrumentsTransportAdapter(instruments);

        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        }, {
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        }]);
        instruments.selectItemById("tool-b");

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_MOVE_ITEM]({
            meta: {
                sourceItemId: "tool-a",
                targetItemId: "tool-c",
                position: "before"
            }
        })).toBe(true);
        expect(instruments.getItemDescriptors().map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
        expect(instruments.getSelectedItemId()).toBe("tool-b");

        expect(adapter.getTransportHandlers().accept[INSTRUMENTS_MOVE_ITEM]({
            meta: {
                sourceItemId: "tool-missing",
                targetItemId: "tool-c"
            }
        })).toBe(false);
    });

    it("requests item selection through semantic command when a sender is available", () => {
        let instruments = new Instruments();

        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        }]);

        expect(instruments.requestSelectItem("tool-b")).toBe(true);
        expect(instruments.getSelectedItemId()).toBe("tool-b");

        let sender = {
            sendMessage: vi.fn()
        };
        instruments.setRuntimeContract({
            pluginId: "Instruments",
            instanceId: "leftInstruments",
            room: "workspace.instruments"
        });
        instruments.setSender(sender);

        expect(instruments.requestSelectItem("tool-a")).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: INSTRUMENTS_SELECT_ITEM,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Instruments",
                        instanceId: "leftInstruments"
                    },
                    itemId: "tool-a"
                },
                family: "command",
                room: "workspace.instruments",
                semantic: "semantic",
                transient: false
            }
        });
        expect(instruments.getSelectedItemId()).toBe("tool-b");
    });

    it("delegates UI item clicks through the selection request API", () => {
        let instruments = new Instruments();
        let toolElement = document.createElement("div");
        toolElement.id = "tool-b";
        let requestSelectItem = vi.spyOn(instruments, "requestSelectItem").mockReturnValue(true);
        let selectItemById = vi.spyOn(instruments, "selectItemById").mockReturnValue(true);

        instruments.getUI().executeHandle({
            currentTarget: toolElement,
            data: {
                component: instruments
            }
        });

        expect(requestSelectItem).toHaveBeenCalledWith("tool-b");
        expect(selectItemById).not.toHaveBeenCalled();
    });

    it("executes configured command items without selecting a hosted tool plugin", () => {
        let instruments = new Instruments();
        let adapter = new InstrumentsTransportAdapter(instruments);
        let sender = {
            sendMessage: vi.fn()
        };
        adapter.setSender(sender);

        instruments.replaceItemsFromState([{
            id: "tool-dialog",
            name: "Dialog",
            label: "Open dialog",
            icon: "<div>!</div>",
            target: {
                pluginId: "ModalDialog",
                instanceId: "standModalDialog"
            },
            command: {
                message: MODAL_DIALOG_OPEN,
                family: "command",
                room: "workspace.dialogs",
                semantic: "semantic",
                transient: false,
                data: {
                    title: "Stand dialog"
                }
            }
        }, {
            id: "tool-plugin",
            target: {
                pluginId: "PluginTool",
                instanceId: null
            }
        }]);

        let toolElement = document.createElement("div");
        toolElement.id = "tool-dialog";
        let requestSelectItem = vi.spyOn(instruments, "requestSelectItem");

        expect(instruments.getItemDescriptorByPluginRef({
            pluginId: "ModalDialog",
            instanceId: "standModalDialog"
        })).toBe(null);
        expect(instruments.getItemCommandSpecById("tool-dialog")).toMatchObject({
            type: "free-command",
            target: {
                pluginId: "ModalDialog",
                instanceId: "standModalDialog"
            },
            command: {
                message: MODAL_DIALOG_OPEN
            }
        });

        instruments.getUI().executeHandle({
            currentTarget: toolElement,
            data: {
                component: instruments
            }
        });

        expect(requestSelectItem).not.toHaveBeenCalled();
        expect(instruments.getSelectedItemId()).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: MODAL_DIALOG_OPEN,
                priority: 1,
                meta: {
                    title: "Stand dialog",
                    target: {
                        pluginId: "ModalDialog",
                        instanceId: "standModalDialog"
                    }
                },
                family: "command",
                room: "workspace.dialogs",
                semantic: "semantic",
                transient: false
            }
        });
    });

    it("rejects instrument command data with a conflicting runtime target", () => {
        let instruments = new Instruments();
        let sender = {
            sendMessage: vi.fn()
        };
        let adapter = new InstrumentsTransportAdapter(instruments);
        adapter.setSender(sender);

        expect(() => adapter.executeInstrumentCommand({
            type: "free-command",
            target: {
                pluginId: "ModalDialog",
                instanceId: "standModalDialog"
            },
            command: {
                message: MODAL_DIALOG_OPEN,
                data: {
                    target: {
                        pluginId: "OtherDialog",
                        instanceId: "standModalDialog"
                    }
                }
            }
        })).toThrow("Instrument command data target must match command target");
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

    it("executes split pane toggle command items through the targeted runtime component", () => {
        let instruments = new Instruments();
        let splitPane = {
            requestTogglePaneVisibility: vi.fn(() => true)
        };
        let adapter = new InstrumentsTransportAdapter(instruments);
        adapter.setSender({
            getBus() {
                return {
                    getPluginInstanceResolver() {
                        return {
                            resolve(target) {
                                return target.pluginId === "WorkspaceLayoutSplit"
                                && target.instanceId === "workspaceLayoutSplit"
                                    ? {
                                        getComponent() {
                                            return splitPane;
                                        }
                                    }
                                    : null;
                            }
                        };
                    }
                };
            }
        });

        instruments.replaceItemsFromState([{
            id: "tool-right-reveal",
            name: "Right reveal",
            label: "Right reveal",
            target: {
                pluginId: "WorkspaceLayoutSplit",
                instanceId: "workspaceLayoutSplit"
            },
            command: {
                kind: "split-pane-toggle",
                data: {
                    paneId: "right-reveal",
                    sizePx: 320
                }
            }
        }]);

        let toolElement = document.createElement("div");
        toolElement.id = "tool-right-reveal";
        let requestSelectItem = vi.spyOn(instruments, "requestSelectItem");

        instruments.getUI().executeHandle({
            currentTarget: toolElement,
            data: {
                component: instruments
            }
        });

        expect(requestSelectItem).not.toHaveBeenCalled();
        expect(instruments.getSelectedItemId()).toBe(null);
        expect(splitPane.requestTogglePaneVisibility).toHaveBeenCalledWith("right-reveal", {
            fallbackSizePx: 320
        });
    });

    it("requests item movement through semantic command when a sender is available", () => {
        let instruments = new Instruments();

        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        }, {
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        }]);

        expect(instruments.requestMoveItem("tool-a", "tool-c", "before")).toBe(true);
        expect(instruments.getItemDescriptors().map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);

        let sender = {
            sendMessage: vi.fn()
        };
        instruments.setRuntimeContract({
            pluginId: "Instruments",
            instanceId: "leftInstruments",
            room: "workspace.instruments"
        });
        instruments.setSender(sender);

        expect(instruments.requestMoveItem("tool-a", "tool-c", "after")).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: INSTRUMENTS_MOVE_ITEM,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Instruments",
                        instanceId: "leftInstruments"
                    },
                    sourceItemId: "tool-a",
                    targetItemId: "tool-c",
                    position: "after"
                },
                family: "command",
                room: "workspace.instruments",
                semantic: "semantic",
                transient: false
            }
        });
        expect(instruments.getItemDescriptors().map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
    });

    it("moves items by id and preserves the selected item", () => {
        let instruments = new Instruments();

        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        });
        instruments.addItem({
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        });
        instruments.addItem({
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        });
        instruments.setSelected(1);

        expect(instruments.moveItemById("tool-a", "tool-c", "before")).toBe(true);
        expect(instruments.getItemDescriptors().map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
        expect(instruments.getSelected()).toBe(0);
    });

    it("roundtrips panel layout state without serializing tool children", () => {
        let instruments = new Instruments();
        let usefulChild = new TopBar();

        instruments.setPosition("right");
        usefulChild.setComponentConfigName("InspectorPane");
        instruments.addTo("body", usefulChild);
        instruments.replaceItemsFromState([{
            id: "tool-a",
            target: {
                pluginId: "InspectorTool",
                instanceId: "leftInspectorTool"
            }
        }, {
            id: "tool-b",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        }]);
        instruments.addDisabledIds(["tool-b"]);
        instruments.selectItemById("tool-a");

        let config = instruments.toConfig();

        expect(config.children).toEqual([{
            component: "InspectorPane",
            role: "body"
        }]);
        expect(config.state).toEqual({
            position: "right",
            items: [{
                id: "tool-a",
                target: {
                    pluginId: "InspectorTool",
                    instanceId: "leftInspectorTool"
                }
            }, {
                id: "tool-b",
                target: {
                    pluginId: "InspectorTool",
                    instanceId: "rightInspectorTool"
                }
            }],
            selectedItemId: "tool-a",
            disabledIds: ["tool-b"]
        });

        let restored = new Instruments();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getPosition()).toBe("right");
        expect(restored.getItemDescriptors()).toMatchObject([{
            id: "tool-a",
            name: "InspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "leftInspectorTool"
            }
        }, {
            id: "tool-b",
            name: "InspectorTool",
            target: {
                pluginId: "InspectorTool",
                instanceId: "rightInspectorTool"
            }
        }]);
        expect(restored.getSelectedItemId()).toBe("tool-a");
        expect(restored.getDisabledIds()).toEqual(["tool-b"]);
    });

    it("roundtrips fixed dock item DnD mode", () => {
        let instruments = new Instruments();
        instruments.setFramePanelMovable(false);

        let config = instruments.toConfig();

        expect(config.state.framePanelMovable).toBe(false);

        let restored = new Instruments();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.isFramePanelMovable()).toBe(false);
        expect(restored.getDraggableProgram().dragCondition(restored.getHtml().get(), restored)).toBe(false);
    });

    it("rejects noncanonical top-level item target state", () => {
        let instruments = new Instruments();

        instruments.replaceItemsFromState([{
            id: "tool-existing",
            target: {
                pluginId: "ExistingTool",
                instanceId: "existingTool"
            }
        }]);

        expect(() => instruments.replaceItemsFromState([{
            id: "tool-a",
            pluginId: "InspectorTool",
            instanceId: "leftInspectorTool"
        }])).toThrow("Instrument item target identity must be declared in target");

        expect(instruments.getItemDescriptors()).toMatchObject([{
            id: "tool-existing",
            name: "ExistingTool",
            target: {
                pluginId: "ExistingTool",
                instanceId: "existingTool"
            }
        }]);
    });

    it("does not use direct item name as plugin identity", () => {
        let instruments = new Instruments();

        instruments.addItem({
            id: "tool-a",
            name: "LegacyTool"
        });

        expect(instruments.getItemDescriptorById("tool-a")).toMatchObject({
            name: "LegacyTool",
            target: null
        });
        expect(instruments.getStateEnvironment().items).toBeUndefined();
    });

    it("projects model items into tool children with fallback icon markup", () => {
        let instruments = new Instruments();
        instruments.bus = {
            getPluginReferenceResolver() {
                return {
                    getPresentation() {
                        return {
                            icon: null,
                            title: "Plug Visual"
                        };
                    }
                };
            }
        };

        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "PlugVis",
                instanceId: null
            }
        });

        let tools = instruments.getTools();
        expect(tools).toHaveLength(1);
        expect(tools[0].getId()).toBe("tool-a");
        expect(tools[0].getActionCommand()).toBe("plugin:PlugVis");
        expect(tools[0].getLabel()).toBe("Plug Visual");
        expect(tools[0].getIcon()).toContain("<div>P</div>");
    });

    it("projects reordered tools into panel-slots DOM order", () => {
        let instruments = new Instruments();

        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        });
        instruments.addItem({
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        });
        instruments.addItem({
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        });

        expect(instruments.moveItemById("tool-a", "tool-c", "before")).toBe(true);

        let root = instruments.getHtml().get();
        let slotsContainer = root.querySelector('[data-ym-role="panel-slots"]');
        expect(Array.from(slotsContainer.children).map((element) => element.id).filter(Boolean)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
    });

    it("reorders projected tools without moving useful non-tool children", () => {
        let instruments = new Instruments();
        let usefulChild = new TopBar();

        usefulChild.setComponentConfigName("InspectorPane");
        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        });
        instruments.addTo("body", usefulChild);
        instruments.addItem({
            id: "tool-b",
            target: {
                pluginId: "Beta",
                instanceId: null
            }
        });
        instruments.addItem({
            id: "tool-c",
            target: {
                pluginId: "Gamma",
                instanceId: null
            }
        });

        expect(instruments.moveItemById("tool-a", "tool-c", "before")).toBe(true);

        expect(instruments.getTools().map((tool) => tool.getId())).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
        expect(instruments.getChildrenInRole("body")).toEqual([usefulChild]);
        expect(instruments.getChildComponents()[1]).toBe(usefulChild);
    });

    it("resolves tools by id without matching unrelated children", () => {
        let instruments = new Instruments();
        let usefulChild = new TopBar();

        usefulChild.setId("tool-a");
        instruments.addTo("body", usefulChild);
        instruments.addItem({
            id: "tool-a",
            target: {
                pluginId: "Alpha",
                instanceId: null
            }
        });

        let tool = instruments.getToolById("tool-a");

        expect(tool).not.toBe(usefulChild);
        expect(tool.getId()).toBe("tool-a");
        expect(instruments.getToolByActionCommand(tool.getActionCommand())).toBe(tool);
        expect(instruments.getComponentOf).toBeUndefined();
    });

});
