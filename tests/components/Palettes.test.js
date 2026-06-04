// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Frame from "../../src/components/Frame.js";
import Palettes from "../../src/components/Palettes.js";
import Plugin from "../../src/components/Plugin.js";
import Slot from "../../src/components/Slot.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import TopBar from "../../src/components/TopBar.js";
import PalettesDropZone from "../../src/dnd2/PalettesDropZone.js";
import PalettesTransportAdapter from "../../src/components/transport/PalettesTransportAdapter.js";
import MenuBar from "../../src/components/MenuBar.js";
import MenuBarTransportAdapter from "../../src/components/transport/MenuBarTransportAdapter.js";
import Bus from "../../src/bus/Bus.js";
import {
    CREATE_MENU_ITEMS,
    createPlatformUiJobMessage,
    PALETTES_TOGGLE_PLUGIN
} from "../../src/bus/PlatformUiMessageNames.js";
import {
    PALETTES_MOVE_SLOT,
    PALETTES_RESIZE_PANEL,
    PALETTES_RESIZE_SLOT,
    PALETTES_SET_SIZE_MODE,
    PALETTES_TRANSFER_SLOT,
    PALETTES_TOGGLE_SLOT_SELECTION
} from "../../src/components/PalettesIntentNames.js";
import {
    createRuntimeJobMessage,
    DECLARE_PLUGIN_DEFINITION
} from "../../src/bus/RuntimeMessageNames.js";
import {createRoleTemplate} from "../../src/components/ui/RoleTemplate.js";

function createComponentTestEnvironment(config, registry = {}) {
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
            let ComponentType = registry[componentType] || TopBar;
            let component = new ComponentType();
            component.setComponentConfigName(componentType);
            return component;
        },
        notifyComponentCreated() {
            return true;
        }
    };
}

function waitForTimers() {
    return new Promise((resolve) => setTimeout(resolve, 0));
}

function flushQueue(bus) {
    bus.getQueueTransport().flush();
}

async function drainQueue(bus) {
    flushQueue(bus);
    await waitForTimers();
    flushQueue(bus);
}

function createScriptStub(src) {
    return {
        tagName: "SCRIPT",
        getAttribute(name) {
            return name === "src" ? src : null;
        }
    };
}

function installImmediatePluginLoadStrategy(bus, entryPoint) {
    let strategyRecord = {
        name: "test-immediate",
        requestedName: "test-immediate",
        fallback: false,
        strategy: {
            load: vi.fn((event, onLoad) => {
                let script = createScriptStub(event.meta.self.src);
                onLoad({
                    type: "load"
                }, event, script);
                return script;
            }),
            reload: vi.fn((event, onLoad) => {
                let script = createScriptStub(event.meta.self.src);
                onLoad({
                    type: "load"
                }, event, script);
                return script;
            }),
            resolve: vi.fn(() => entryPoint),
            clear: vi.fn()
        }
    };

    bus.getPluginLoader().strategySelector = {
        select: vi.fn(() => strategyRecord)
    };

    return strategyRecord;
}

function createLazyPanelDefinition() {
    return {
        pluginId: "LazyPanel",
        pluginType: "visible",
        manifest: {
            identity: {
                id: "LazyPanel",
                title: "Lazy Panel"
            },
            presentation: {
                icon: "<svg>manifest</svg>"
            }
        },
        runtime: {
            lazyLoad: true,
            deferredEndpointAllowed: true,
            instanceId: "lazyPanelA",
            room: "workspace.lazy.panel",
            supportedProfiles: ["panel-docked"],
            defaultProfile: "panel-docked"
        },
        registerMeta: {
            target: {
                pluginId: "LazyPanel",
                instanceId: "lazyPanelA"
            },
            self: {
                src: "dist/lazy-panel.js",
                type: "text/javascript"
            },
            loader: {
                mode: "test-immediate"
            }
        },
        transport: {
            accept: {
                OPEN: {
                    family: "command",
                    room: "workspace.lazy.panel"
                }
            },
            publish: {},
            subscribe: {}
        }
    };
}

function triggerMenuItem(menuItem) {
    menuItem.actionPerformed({
        getActionCommand() {
            return menuItem.getActionCommand();
        }
    });
}

describe("Palettes", () => {

    it("creates placeholder slots for deferred plugins and binds them after register complete", () => {
        let livePlugin = {
            getName() {
                return "LazyViewer";
            },
            getTitle() {
                return "Lazy Viewer";
            },
            getIcon() {
                return "<svg>live</svg>";
            },
            getHtml() {
                return "<div>Lazy Viewer</div>";
            }
        };
        let resolver = {
            resolve: vi.fn((pluginName, options = {}) => options.activateDeferred === true ? null : livePlugin),
            getPresentation: vi.fn(() => ({
                title: "Lazy Viewer",
                icon: "<svg>menu</svg>"
            }))
        };
        let palettes = new Palettes();
        palettes.bus = {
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

        palettes.togglePlugin("LazyViewer");

        let slot = palettes.getSlotByPluginRef("LazyViewer");
        expect(slot).toBeTruthy();
        expect(palettes.getSlotDescriptorByPluginRef("LazyViewer")).toMatchObject({
            target: {
                pluginId: "LazyViewer",
                instanceId: null
            },
            label: "Lazy Viewer",
            icon: "<svg>menu</svg>",
            pluginBound: false
        });

        palettes.handlePluginRegistered("LazyViewer");

        expect(slot.getPlugin()).toBeInstanceOf(Plugin);
        expect(palettes.getSlotDescriptorByPluginRef("LazyViewer")).toMatchObject({
            target: {
                pluginId: "LazyViewer",
                instanceId: null
            },
            pluginBound: true,
            runtimeProfile: "panel-docked"
        });
        expect(slot.getPlugin().getPlugin()).toBe(livePlugin);
        expect(resolver.resolve).toHaveBeenNthCalledWith(1, {
            pluginId: "LazyViewer",
            instanceId: null
        }, {
            activateDeferred: true
        });
        expect(resolver.resolve).toHaveBeenNthCalledWith(2, {
            pluginId: "LazyViewer",
            instanceId: null
        }, {
            activateDeferred: false
        });
    });

    it("opens a lazy visible plugin from a menu placement command after runtime handoff", async () => {
        let bus = new Bus();
        let menuBar = new MenuBar();
        let palettes = new Palettes();
        let menuAdapter = new MenuBarTransportAdapter(menuBar);
        let palettesAdapter = new PalettesTransportAdapter(palettes);
        let transportErrors = [];
        let livePlugin = null;
        let entryPoint = {
            createPlugin: vi.fn((context) => {
                expect(context.pluginId).toBe("LazyPanel");
                expect(context.instanceId).toBe("lazyPanelA");
                livePlugin = {
                    getName() {
                        return "LazyPanel";
                    },
                    getInstanceId() {
                        return "lazyPanelA";
                    },
                    getTitle() {
                        return "Lazy Panel Live";
                    },
                    getIcon() {
                        return "<svg>live</svg>";
                    },
                    getHtml() {
                        return "<section>Lazy Panel Live</section>";
                    },
                    getTransportHandlers() {
                        return {
                            accept: {
                                OPEN() {
                                }
                            },
                            subscribe: {}
                        };
                    }
                };
                return livePlugin;
            })
        };
        let strategyRecord = installImmediatePluginLoadStrategy(bus, entryPoint);
        let target = {
            pluginId: "LazyPanel",
            instanceId: "lazyPanelA"
        };

        bus.getQueueTransport().addEventListener("error", (event) => {
            transportErrors.push(event.error);
        });
        menuBar.setBus(bus);
        palettes.setBus(bus);
        bus.registerPlugin(menuAdapter);
        bus.registerPlugin(palettesAdapter);

        bus.getSender().sendMessage(createRuntimeJobMessage(
            DECLARE_PLUGIN_DEFINITION,
            createLazyPanelDefinition()
        ));
        flushQueue(bus);

        bus.getSender().sendMessage(createPlatformUiJobMessage(CREATE_MENU_ITEMS, {
            target: target,
            placementArea: "palettes",
            menus: [{
                path: "Window/Show Lazy Panel",
                icon: "<svg>menu</svg>"
            }]
        }));
        flushQueue(bus);

        let menuItem = menuBar.getMenuEntryByPath("Window/Show Lazy Panel");
        expect(menuItem).toBeTruthy();

        triggerMenuItem(menuItem);
        flushQueue(bus);

        let slot = palettes.getSlotByPluginRef(target);
        expect(slot).toBeTruthy();
        expect(slot.getPlugin()).toBe(null);
        expect(slot.getLabel()).toBe("Lazy Panel");
        expect(slot.getIcon()).toBe("<svg>manifest</svg>");
        expect(bus.getDeferredPluginRuntime().getByInstanceId("lazyPanelA")).toMatchObject({
            pluginId: "LazyPanel",
            instanceId: "lazyPanelA",
            activationState: "activating",
            endpointState: "handoff"
        });

        await drainQueue(bus);

        expect(strategyRecord.strategy.load).toHaveBeenCalledTimes(1);
        expect(entryPoint.createPlugin).toHaveBeenCalledTimes(1);
        expect(slot.getPlugin()).toBeInstanceOf(Plugin);
        expect(slot.getPlugin().getPlugin()).toBe(livePlugin);
        expect(slot.getPlugin().getRuntimeProfile()).toBe("panel-docked");
        expect(bus.getDeferredPluginRuntime().getByInstanceId("lazyPanelA")).toMatchObject({
            definitionState: "active",
            endpointState: "detached",
            activationState: "active",
            bufferedCount: 0,
            ready: true
        });
        expect(transportErrors).toEqual([]);
        expect(bus.getDispatchErrorLog()).toEqual([]);
    });

    it("keeps repeated plugin ids separated by instance target in slots", () => {
        let palettes = new Palettes();

        expect(palettes.togglePlugin({
            pluginId: "InspectorPanel",
            instanceId: "leftInspector"
        })).toBe(true);
        expect(palettes.togglePlugin({
            pluginId: "InspectorPanel",
            instanceId: "rightInspector"
        })).toBe(true);

        expect(palettes.getSlotDescriptors()).toHaveLength(2);
        expect(palettes.getSlotDescriptorByPluginRef({
            pluginId: "InspectorPanel",
            instanceId: "leftInspector"
        })).toMatchObject({
            target: {
                pluginId: "InspectorPanel",
                instanceId: "leftInspector"
            }
        });
        expect(palettes.getSlotDescriptorByPluginRef({
            pluginId: "InspectorPanel",
            instanceId: "rightInspector"
        })).toMatchObject({
            target: {
                pluginId: "InspectorPanel",
                instanceId: "rightInspector"
            }
        });

        expect(palettes.togglePlugin({
            pluginId: "InspectorPanel",
            instanceId: "leftInspector"
        })).toBe(true);
        expect(palettes.getSlotDescriptors()).toHaveLength(1);
        expect(palettes.getSlotDescriptorByPluginRef({
            pluginId: "InspectorPanel",
            instanceId: "rightInspector"
        })).not.toBe(null);
    });

    it("toggles a transferred plugin slot without creating a duplicate binding", () => {
        let frame = new Frame();
        let source = new Palettes();
        let target = new Palettes();
        let livePlugin = {
            terminate: vi.fn(),
            getName() {
                return "TestExternalPlugin";
            },
            getTitle() {
                return "Test external plugin";
            },
            getHtml() {
                return "<section>Test external plugin</section>";
            }
        };
        let resolver = {
            resolve: vi.fn(() => livePlugin),
            getPresentation: vi.fn(() => ({
                title: "Test external plugin"
            }))
        };
        let bus = {
            getPluginReferenceResolver() {
                return resolver;
            },
            getPluginDefinitionRegistry() {
                return {
                    getDefinition() {
                        return null;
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
        let pluginRef = {
            pluginId: "TestExternalPlugin",
            instanceId: "testExternalPlugin"
        };

        frame.setBus(bus);
        frame.addTo("left", source);
        frame.addTo("right", target);

        expect(source.togglePlugin(pluginRef)).toBe(true);
        let moved = source.getSlotByPluginRef(pluginRef);
        expect(moved).toBeInstanceOf(Slot);
        expect(target.transferSlotToIndex(moved, 0)).toBe(true);

        expect(source.getSlotByPluginRef(pluginRef)).toBe(null);
        expect(target.getSlotByPluginRef(pluginRef)).toBe(moved);
        expect(source.togglePlugin(pluginRef)).toBe(true);

        expect(source.getSlotByPluginRef(pluginRef)).toBe(null);
        expect(target.getSlotByPluginRef(pluginRef)).toBe(null);
        expect(source.getSlotDescriptors()).toHaveLength(0);
        expect(target.getSlotDescriptors()).toHaveLength(0);
        expect(resolver.resolve).toHaveBeenCalledTimes(1);
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);
    });

    it("returns cloned slot descriptors without exposing slot target mutation", () => {
        let palettes = new Palettes();
        let slot = new Slot();

        slot.setId("slot-a");
        palettes.applySlotPresentation(slot, {
            pluginId: "Alpha",
            instanceId: "alphaPanel"
        });
        palettes.add(slot);

        let descriptor = palettes.getSlotDescriptors()[0];
        descriptor.target.instanceId = "changed";

        expect(palettes.getSlotDescriptorById("slot-a").target).toEqual({
            pluginId: "Alpha",
            instanceId: "alphaPanel"
        });
    });

    it("exposes selected slot and binding state through root descriptors", () => {
        let livePlugin = {
            getName() {
                return "AlphaPanel";
            },
            getTitle() {
                return "Alpha Panel";
            },
            getHtml() {
                return "<section>Alpha Panel</section>";
            }
        };
        let resolver = {
            resolve: vi.fn(() => livePlugin),
            getPresentation: vi.fn(() => ({
                title: "Alpha Panel"
            }))
        };
        let palettes = new Palettes();
        palettes.bus = {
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

        expect(palettes.getSelectedSlotDescriptor()).toBe(null);
        expect(palettes.getActivePluginBindingDescriptor()).toEqual({
            slotId: null,
            target: null,
            bound: false,
            pluginName: null,
            runtimeProfile: null
        });

        palettes.togglePlugin({
            pluginId: "AlphaPanel",
            instanceId: "alphaPanel"
        });
        let slot = palettes.getSlotByPluginRef({
            pluginId: "AlphaPanel",
            instanceId: "alphaPanel"
        });
        palettes.selectSlotById(slot.getId());

        expect(palettes.getSelectedSlotDescriptor()).toMatchObject({
            id: slot.getId(),
            target: {
                pluginId: "AlphaPanel",
                instanceId: "alphaPanel"
            },
            selected: true,
            label: "Alpha Panel",
            pluginBound: true
        });
        expect(palettes.getActivePluginBindingDescriptor()).toMatchObject({
            slotId: slot.getId(),
            target: {
                pluginId: "AlphaPanel",
                instanceId: "alphaPanel"
            },
            bound: true,
            pluginName: "AlphaPanel",
            runtimeProfile: "panel-docked"
        });
    });

    it("keeps selected slot when panel layout mode changes", () => {
        let palettes = new Palettes();
        let slot = new Slot();

        slot.setId("slot-a");
        palettes.applySlotPresentation(slot, {
            pluginId: "Alpha",
            instanceId: "alphaPanel"
        });
        palettes.add(slot);
        palettes.selectSlotById("slot-a");

        expect(palettes.setPosition("left")).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(slot.isSelected()).toBe(true);

        expect(palettes.setSizeMode("min")).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(slot.isSelected()).toBe(true);

        expect(palettes.setSizeMode("normal")).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(slot.isSelected()).toBe(true);
    });

    it("passes placement target payloads through the transport adapter", () => {
        let palettes = new Palettes();
        let adapter = new PalettesTransportAdapter(palettes);
        let target = {
            pluginId: "InspectorPanel",
            instanceId: "rightInspector"
        };
        vi.spyOn(palettes, "togglePlugin").mockReturnValue(true);

        expect(adapter.getTransportHandlers().accept[PALETTES_TOGGLE_PLUGIN]({
            meta: {
                target: target,
                placementArea: "palettes"
            }
        })).toBe(true);
        expect(palettes.togglePlugin).toHaveBeenCalledWith(target);

        expect(adapter.getTransportHandlers().accept[PALETTES_TOGGLE_PLUGIN]({
            meta: {
                pluginId: "InspectorPanel",
                instanceId: "rightInspector",
                placementArea: "palettes"
            }
        })).toBe(false);
        expect(palettes.togglePlugin).toHaveBeenCalledTimes(1);
    });

    it("moves slots by id and preserves the selected slot", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");
        third.setId("slot-c");
        third.setPluginId("Gamma");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);
        palettes.setSelected(1);

        expect(palettes.moveSlotById("slot-a", "slot-c", "after")).toBe(true);
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-b",
            "slot-c",
            "slot-a"
        ]);
        expect(palettes.getSelectedSlotId()).toBe("slot-b");
    });

    it("transfers slots between palettes without cloning the slot dom", () => {
        let source = new Palettes();
        let target = new Palettes();
        let first = new Slot();
        let moved = new Slot();
        let targetFirst = new Slot();
        let targetSecond = new Slot();

        first.setId("slot-a");
        moved.setId("slot-b");
        targetFirst.setId("target-a");
        targetSecond.setId("target-b");

        source.add(first);
        source.add(moved);
        target.add(targetFirst);
        target.add(targetSecond);
        source.selectSlotById("slot-b");
        target.selectSlotById("target-b");

        let movedElement = moved.getHtml().get();

        expect(target.transferSlotToIndex(moved, 1)).toBe(true);

        expect(source.getSlots().map((slot) => slot.getId())).toEqual(["slot-a"]);
        expect(target.getSlots().map((slot) => slot.getId())).toEqual([
            "target-a",
            "slot-b",
            "target-b"
        ]);
        expect(moved.getParent()).toBe(target);
        expect(moved.getRole()).toBe("default");
        expect(moved.getHtml().get()).toBe(movedElement);
        expect(target.getHtml().get().querySelector("#slot-b")).toBe(movedElement);
        expect(source.getSelectedSlotId()).toBe(null);
        expect(target.getSelectedSlotId()).toBe("target-b");
        expect(moved.isSelected()).toBe(false);
        expect(targetSecond.isSelected()).toBe(true);
    });

    it("rejects invalid palette slot transfers", () => {
        let source = new Palettes();
        let target = new Palettes();
        let moved = new Slot();
        let duplicate = new Slot();

        moved.setId("slot-a");
        duplicate.setId("slot-a");

        source.add(moved);
        target.add(duplicate);

        expect(target.canTransferSlotToIndex(moved, 0)).toBe(false);
        expect(target.transferSlotToIndex(moved, 0)).toBe(false);
        expect(target.transferSlotToIndex(moved, -1)).toBe(false);
        expect(target.transferSlotToIndex(moved, 2)).toBe(false);
        expect(source.getSlots().map((slot) => slot.getId())).toEqual(["slot-a"]);
        expect(target.getSlots().map((slot) => slot.getId())).toEqual(["slot-a"]);
    });

    it("reorders slots without moving useful non-slot children", () => {
        let palettes = new Palettes();
        let usefulChild = new TopBar();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();

        first.setId("slot-a");
        second.setId("slot-b");
        third.setId("slot-c");

        palettes.add(first);
        palettes.addTo("body", usefulChild);
        palettes.add(second);
        palettes.add(third);

        expect(palettes.moveSlotToIndex("slot-a", 2)).toBe(true);

        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-b",
            "slot-c",
            "slot-a"
        ]);
        expect(palettes.getChildComponents()[1]).toBe(usefulChild);
    });

    it("resolves slots by id without matching unrelated children", () => {
        let palettes = new Palettes();
        let usefulChild = new TopBar();
        let slot = new Slot();

        usefulChild.setId("same-id");
        slot.setId("same-id");
        palettes.addTo("body", usefulChild);
        palettes.add(slot);

        expect(palettes.getSlotById("same-id")).toBe(slot);
    });

    it("drops slot reorder through palettes public api and preserves selection", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();
        let dropZone = new PalettesDropZone();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");
        third.setId("slot-c");
        third.setPluginId("Gamma");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);
        palettes.selectSlotById("slot-b");

        let moveSlotToIndex = vi.spyOn(palettes, "moveSlotToIndex");

        expect(dropZone.dropCondition(first, palettes, 0, "default", palettes, 2, "default")).toBe(true);
        expect(dropZone.drop(first, palettes, 0, "default", palettes, 2, "default")).toBe(true);

        expect(moveSlotToIndex).toHaveBeenCalledWith("slot-a", 2);
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-b",
            "slot-c",
            "slot-a"
        ]);
        expect(palettes.getSelectedSlotId()).toBe("slot-b");
    });

    it("drops slot transfer between palettes through the target palettes public api", () => {
        let source = new Palettes();
        let target = new Palettes();
        let first = new Slot();
        let moved = new Slot();
        let targetFirst = new Slot();
        let targetSecond = new Slot();
        let dropZone = new PalettesDropZone();

        first.setId("slot-a");
        moved.setId("slot-b");
        targetFirst.setId("target-a");
        targetSecond.setId("target-b");

        source.add(first);
        source.add(moved);
        target.add(targetFirst);
        target.add(targetSecond);

        expect(dropZone.dropCondition(moved, source, 1, "default", target, 1, "default")).toBe(true);
        expect(dropZone.drop(moved, source, 1, "default", target, 1, "default")).toBe(true);

        expect(source.getSlots().map((slot) => slot.getId())).toEqual(["slot-a"]);
        expect(target.getSlots().map((slot) => slot.getId())).toEqual([
            "target-a",
            "slot-b",
            "target-b"
        ]);
        expect(moved.getParent()).toBe(target);
    });

    it("drops slot transfer into an empty palettes at index zero", () => {
        let source = new Palettes();
        let target = new Palettes();
        let moved = new Slot();
        let dropZone = new PalettesDropZone();

        moved.setId("slot-a");
        source.add(moved);

        expect(dropZone.dropCondition(moved, source, 0, "default", target, 0, "default")).toBe(true);
        expect(dropZone.drop(moved, source, 0, "default", target, 0, "default")).toBe(true);

        expect(source.getSlots()).toEqual([]);
        expect(target.getSlots().map((slot) => slot.getId())).toEqual(["slot-a"]);
    });

    it("requests palette-to-palette slot transfer through semantic command when a sender is available", () => {
        let source = new Palettes();
        let target = new Palettes();
        let moved = new Slot();
        let targetSlot = new Slot();
        let dropZone = new PalettesDropZone();
        let sent = [];

        moved.setId("slot-a");
        targetSlot.setId("target-a");

        source.add(moved);
        target.add(targetSlot);
        source.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "leftPalettes",
            room: "workspace.panels"
        });
        target.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        target.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(dropZone.drop(moved, source, 0, "default", target, 0, "default")).toBe(true);
        expect(source.getSlots().map((slot) => slot.getId())).toEqual(["slot-a"]);
        expect(target.getSlots().map((slot) => slot.getId())).toEqual(["target-a"]);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            head: "job",
            body: {
                name: PALETTES_TRANSFER_SLOT,
                family: "command",
                room: "workspace.panels",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "Palettes",
                        instanceId: "rightPalettes"
                    },
                    source: {
                        pluginId: "Palettes",
                        instanceId: "leftPalettes"
                    },
                    slotId: "slot-a",
                    toIndex: 0
                }
            }
        });
    });

    it("requests slot reorder through semantic command when a sender is available", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();
        let sent = [];

        first.setId("slot-a");
        second.setId("slot-b");
        third.setId("slot-c");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);
        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(palettes.requestMoveSlotToIndex("slot-c", 0)).toBe(true);
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-a",
            "slot-b",
            "slot-c"
        ]);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            head: "job",
            body: {
                name: PALETTES_MOVE_SLOT,
                family: "command",
                room: "workspace.panels",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "Palettes",
                        instanceId: "rightPalettes"
                    },
                    slotId: "slot-c",
                    toIndex: 0
                }
            }
        });
    });

    it("requests slot selection toggle through semantic command when a sender is available", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let sent = [];

        first.setId("slot-a");
        second.setId("slot-b");

        palettes.add(first);
        palettes.add(second);
        palettes.selectSlotById("slot-a");
        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(palettes.requestToggleSlotSelectionById("slot-b")).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            head: "job",
            body: {
                name: PALETTES_TOGGLE_SLOT_SELECTION,
                family: "command",
                room: "workspace.panels",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "Palettes",
                        instanceId: "rightPalettes"
                    },
                    slotId: "slot-b"
                }
            }
        });
    });

    it("requests panel size mode through semantic command when a sender is available", () => {
        let palettes = new Palettes();
        let sent = [];

        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(palettes.requestSetSizeMode("min")).toBe(true);
        expect(palettes.getSizeMode()).toBe("normal");
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            body: {
                name: PALETTES_SET_SIZE_MODE,
                family: "command",
                room: "workspace.panels",
                meta: {
                    target: {
                        pluginId: "Palettes",
                        instanceId: "rightPalettes"
                    },
                    sizeMode: "min"
                }
            }
        });
    });

    it("requests slot resize through semantic command when a sender is available", () => {
        let palettes = new Palettes();
        let slot = new Slot();
        let sent = [];

        slot.setId("slot-a");
        palettes.add(slot);
        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(palettes.requestSetSlotHeightPx("slot-a", 175.7)).toBe(true);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(null);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            body: {
                name: PALETTES_RESIZE_SLOT,
                family: "command",
                room: "workspace.panels",
                meta: {
                    target: {
                        pluginId: "Palettes",
                        instanceId: "rightPalettes"
                    },
                    slotId: "slot-a",
                    heightPx: 176
                }
            }
        });
    });

    it("requests panel resize through semantic command when a sender is available", () => {
        let palettes = new Palettes();
        let sent = [];

        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(palettes.requestSetPanelWidthPx(321.6)).toBe(true);
        expect(palettes.getPanelWidthPx()).toBe(null);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            body: {
                name: PALETTES_RESIZE_PANEL,
                family: "command",
                room: "workspace.panels",
                meta: {
                    target: {
                        pluginId: "Palettes",
                        instanceId: "rightPalettes"
                    },
                    widthPx: 322
                }
            }
        });
    });

    it("uses local fallback for slot resize when runtime sender is unavailable", () => {
        let palettes = new Palettes();
        let slot = new Slot();

        slot.setId("slot-a");
        palettes.add(slot);

        expect(palettes.requestSetSlotHeightPx("slot-a", 64)).toBe(true);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(82);
        expect(palettes.requestSetSlotHeightPx("missing", 120)).toBe(false);
        expect(palettes.requestSetSlotHeightPx("slot-a", "tall")).toBe(false);
        expect(palettes.requestSetSlotHeightPx("slot-a", undefined)).toBe(false);
    });

    it("uses local fallback for panel resize when runtime sender is unavailable", () => {
        let palettes = new Palettes();

        expect(palettes.requestSetPanelWidthPx(1240)).toBe(true);
        expect(palettes.getPanelWidthPx()).toBe(960);
        expect(palettes.requestSetPanelWidthPx("wide")).toBe(false);
        expect(palettes.requestSetPanelWidthPx(undefined)).toBe(false);
    });

    it("sends palette dnd drop as a semantic command when runtime sender is available", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();
        let dropZone = new PalettesDropZone();
        let sent = [];

        first.setId("slot-a");
        second.setId("slot-b");
        third.setId("slot-c");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);
        palettes.setRuntimeContract({
            pluginId: "Palettes",
            instanceId: "rightPalettes",
            room: "workspace.panels"
        });
        palettes.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(dropZone.drop(first, palettes, 0, "default", palettes, 2, "default")).toBe(true);
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-a",
            "slot-b",
            "slot-c"
        ]);
        expect(sent[0].body.name).toBe(PALETTES_MOVE_SLOT);
        expect(sent[0].body.meta).toMatchObject({
            target: {
                pluginId: "Palettes",
                instanceId: "rightPalettes"
            },
            slotId: "slot-a",
            toIndex: 2
        });
    });

    it("rejects invalid palette dnd indexes instead of clamping them", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let dropZone = new PalettesDropZone();

        first.setId("slot-a");
        second.setId("slot-b");

        palettes.add(first);
        palettes.add(second);

        expect(dropZone.dropCondition(first, palettes, 0, "default", palettes, -1, "default")).toBe(false);
        expect(dropZone.dropCondition(first, palettes, 0, "default", palettes, 10, "default")).toBe(false);
        expect(dropZone.dropCondition(first, palettes, 0, "default", palettes, null, "default")).toBe(false);
    });

    it("toggles selected slot off when the same slot is requested again", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");

        palettes.add(first);
        palettes.add(second);

        expect(palettes.toggleSlotSelectionById("slot-a")).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(first.isSelected()).toBe(true);

        expect(palettes.toggleSlotSelectionById("slot-a")).toBe(true);
        expect(palettes.getSelectedSlotId()).toBe(null);
        expect(first.isSelected()).toBe(false);
    });

    it("toggles floating slot panel from the slot icon click", () => {
        let palettes = new Palettes();
        let slot = new Slot();

        slot.setId("slot-a");
        slot.setPluginId("Alpha");
        palettes.add(slot);
        let requestToggleSlotSelectionById = vi.spyOn(palettes, "requestToggleSlotSelectionById");

        document.body.appendChild(palettes.getHtml().get());
        palettes.insertToDocument();

        let icon = document.querySelector("#slot-a [data-ym-role=\"slot-icon\"]");
        icon.dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(requestToggleSlotSelectionById).toHaveBeenCalledWith("slot-a");
        expect(palettes.getSelectedSlotId()).toBe("slot-a");
        expect(slot.isSelected()).toBe(true);

        icon.dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(palettes.getSelectedSlotId()).toBe(null);
        expect(slot.isSelected()).toBe(false);

        palettes.removeFromDocument();
        let root = document.getElementById(palettes.getId());
        if (root != null) {
            root.remove();
        }
    });

    it("delegates panel size controls through the size-mode request API", () => {
        let palettes = new Palettes();
        let requestSetSizeMode = vi.spyOn(palettes, "requestSetSizeMode");

        document.body.appendChild(palettes.getHtml().get());
        palettes.insertToDocument();

        document
            .querySelector("#" + palettes.getId() + " [data-ym-role=\"panel-minimize-trigger\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(requestSetSizeMode).toHaveBeenCalledWith("min");
        expect(palettes.getSizeMode()).toBe("min");

        document
            .querySelector("#" + palettes.getId() + " [data-ym-role=\"panel-collapse-trigger\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(requestSetSizeMode).toHaveBeenCalledWith("normal");
        expect(palettes.getSizeMode()).toBe("normal");

        palettes.removeFromDocument();
        let root = document.getElementById(palettes.getId());
        if (root != null) {
            root.remove();
        }
    });

    it("resizes the expanded panel through the panel resize handle", () => {
        let palettes = new Palettes();
        let requestSetPanelWidthPx = vi.spyOn(palettes, "requestSetPanelWidthPx");
        let root = palettes.getHtml().get();
        let handle = root.querySelector('[data-ym-role="panel-resize-handle"]');

        palettes.setSizeMode("max");
        root.getBoundingClientRect = () => ({width: 266});
        document.body.appendChild(root);
        palettes.insertToDocument();

        handle.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 300,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 240,
            bubbles: true,
            cancelable: true
        }));

        expect(palettes.getPanelWidthPx()).toBe(326);
        expect(root.style.getPropertyValue("--studio-panel-width")).toBe("326px");
        expect(root.getAttribute("data-ym-state-resizing")).toBe("true");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 240,
            bubbles: true,
            cancelable: true
        }));

        expect(requestSetPanelWidthPx).toHaveBeenCalledWith(326);
        expect(root.hasAttribute("data-ym-state-resizing")).toBe(false);

        palettes.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("roundtrips panel layout state without serializing slot children", () => {
        let palettes = new Palettes();
        let slot = new Slot();
        let usefulChild = new TopBar();

        palettes.setPosition("left");
        palettes.setPanelWidthPx(354);
        usefulChild.setComponentConfigName("InspectorPane");
        palettes.addTo("body", usefulChild);
        slot.setId("slot-a");
        palettes.applySlotPresentation(slot, {
            pluginId: "InspectorPanel",
            instanceId: "leftInspector"
        });
        palettes.add(slot);
        palettes.selectSlotById("slot-a");

        let config = palettes.toConfig();

        expect(config.children).toEqual([{
            component: "InspectorPane",
            role: "body"
        }]);
        expect(config.state).toEqual({
            position: "left",
            sizeMode: "normal",
            widthPx: 354,
            slots: [{
                id: "slot-a",
                target: {
                    pluginId: "InspectorPanel",
                    instanceId: "leftInspector"
                }
            }],
            selectedSlotId: "slot-a"
        });

        let restored = new Palettes();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getPosition()).toBe("left");
        expect(restored.getSizeMode()).toBe("normal");
        expect(restored.getPanelWidthPx()).toBe(354);
        expect(restored.getSlotDescriptors()).toHaveLength(1);
        expect(restored.getSelectedSlotId()).toBe("slot-a");
        expect(restored.getSlotDescriptorByPluginRef({
            pluginId: "InspectorPanel",
            instanceId: "leftInspector"
        })).not.toBe(null);
    });

    it("roundtrips fixed dock item DnD mode", () => {
        let palettes = new Palettes();
        palettes.setFramePanelMovable(false);

        let config = palettes.toConfig();

        expect(config.state.framePanelMovable).toBe(false);

        let restored = new Palettes();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.isFramePanelMovable()).toBe(false);
        expect(restored.getDraggableProgram().dragCondition(restored.getHtml().get(), restored)).toBe(false);
    });

    it("restores useful components inside a slot state entry", () => {
        let palettes = new Palettes();
        let config = {
            state: {
                position: "right",
                sizeMode: "normal",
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
                            pluginId: "InspectorTabs",
                            instanceId: "inspectorTabs",
                            room: "workspace.inspector.tabs"
                        },
                        state: {
                            contexts: [{
                                contextId: "panel",
                                title: "Панель"
                            }, {
                                contextId: "data",
                                title: "Данные"
                            }],
                            activeContextId: "panel"
                        }
                    }]
                }],
                selectedSlotId: "palette-bravo"
            }
        };

        palettes.buildFromEnvironment(createComponentTestEnvironment(config, {
            TabbedPane: TabbedPane
        }));

        let slot = palettes.getSlotById("palette-bravo");
        let child = palettes.getSlotComponents("palette-bravo", "control")[0];
        let slotContent = slot.getHtml().get().querySelector('[data-ym-role="slot-content"]');

        expect(slot).toBeInstanceOf(Slot);
        expect(child).toBeInstanceOf(TabbedPane);
        expect(child.getRuntimeIdentity()).toEqual({
            pluginId: "InspectorTabs",
            instanceId: "inspectorTabs",
            room: "workspace.inspector.tabs"
        });
        expect(child.getContextDescriptors().map((descriptor) => descriptor.label)).toEqual([
            "Панель",
            "Данные"
        ]);
        expect(slotContent.querySelector("#" + child.getId())).toBe(child.getHtml().get());
        expect(palettes.toConfig().state.slots[0].children).toEqual([{
            component: "TabbedPane",
            role: "control",
            runtime: {
                pluginId: "InspectorTabs",
                instanceId: "inspectorTabs",
                room: "workspace.inspector.tabs"
            },
            state: {
                contentSwitchStrategy: "retain-mounted",
                contexts: [{
                    contextId: "panel",
                    title: "Панель"
                }, {
                    contextId: "data",
                    title: "Данные"
                }],
                activeContextId: "panel"
            }
        }]);
    });

    it("persists slot height state by stable slot id", () => {
        let palettes = new Palettes();

        palettes.replaceSlotsFromState([{
            id: "slot-a",
            target: {
                pluginId: "InspectorPanel",
                instanceId: "leftInspector"
            },
            heightPx: 214
        }], "slot-a");

        expect(palettes.getSlotHeightPx("slot-a")).toBe(214);
        expect(palettes.getSlotDescriptorById("slot-a")).toMatchObject({
            id: "slot-a",
            heightPx: 214
        });
        expect(palettes.toConfig().state.slots[0]).toMatchObject({
            id: "slot-a",
            heightPx: 214,
            target: {
                pluginId: "InspectorPanel",
                instanceId: "leftInspector"
            }
        });

        expect(palettes.setSlotHeightPx("slot-a", 340)).toBe(true);
        expect(palettes.getSlotHeightPx("slot-a")).toBe(340);
        expect(palettes.setSlotHeightPx("missing", 120)).toBe(false);
    });

    it("rejects noncanonical top-level slot target state", () => {
        let palettes = new Palettes();

        palettes.replaceSlotsFromState([{
            id: "slot-existing",
            target: {
                pluginId: "ExistingPanel",
                instanceId: "existingPanel"
            }
        }]);

        expect(() => palettes.replaceSlotsFromState([{
            id: "slot-a",
            pluginId: "InspectorPanel",
            instanceId: "leftInspector"
        }])).toThrow("Palette slot target identity must be declared in target");

        expect(palettes.getSlotDescriptors()).toHaveLength(1);
        expect(palettes.getSlotDescriptors()[0].id).toBe("slot-existing");
        expect(palettes.getSlotDescriptorByPluginRef({
            pluginId: "ExistingPanel",
            instanceId: "existingPanel"
        })).not.toBe(null);
    });

    it("projects reordered slot DOM in panel-slots order", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");
        third.setId("slot-c");
        third.setPluginId("Gamma");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);

        let root = palettes.getHtml().get();
        let slotsContainer = root.querySelector('[data-ym-role="panel-slots"]');
        let initialChildren = Array.from(slotsContainer.children).filter((element) => element.id.length > 0);

        expect(palettes.moveSlotById("slot-a", "slot-c", "before")).toBe(true);
        expect(slotsContainer.children[0]).toBe(initialChildren[1]);
        expect(slotsContainer.children[1]).toBe(initialChildren[0]);
        expect(slotsContainer.children[2]).toBe(initialChildren[2]);
    });

    it("keeps a temporarily unmounted dragged slot visible after reorder", () => {
        let root = document.createElement("div");
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();
        let ghost = document.createElement("div");

        first.setId("slot-a");
        second.setId("slot-b");
        third.setId("slot-c");
        ghost.id = "slot-ghost";

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);
        root.appendChild(palettes.getHtml().get());
        document.body.appendChild(root);
        palettes.insertToDocument();

        let slotsContainer = document
            .getElementById(palettes.getId())
            .querySelector('[data-ym-role="panel-slots"]');

        expect(first.isDomMounted()).toBe(true);
        expect(first.unmountFromDom()).toBe(true);
        expect(first.isDomMounted()).toBe(false);
        slotsContainer.insertBefore(ghost, slotsContainer.children[2]);

        expect(palettes.moveSlotToIndex("slot-a", 2)).toBe(true);
        expect(first.isDomMounted()).toBe(true);

        let ids = Array.from(slotsContainer.children)
            .map((element) => element.id)
            .filter((id) => id !== "slot-ghost");
        expect(ids).toEqual(["slot-b", "slot-c", "slot-a"]);

        palettes.removeFromDocument();
        root.remove();
    });

    it("moves an existing ghost by target index without counting the ghost itself", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();
        let ghost = document.createElement("div");

        first.setId("slot-a");
        second.setId("slot-b");
        third.setId("slot-c");
        ghost.id = "slot-ghost";

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);

        let slotsContainer = palettes.getHtml().get().querySelector('[data-ym-role="panel-slots"]');
        slotsContainer.insertBefore(ghost, second.getHtml().get());

        palettes.getUI().insertGhost(palettes, ghost, "default", 2);

        expect(Array.from(slotsContainer.children).map((element) => element.id)).toEqual([
            "slot-a",
            "slot-b",
            "slot-ghost",
            "slot-c"
        ]);
    });

    it("binds dnd2 drag sources to slot roots", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");

        palettes.add(first);
        palettes.add(second);

        let firstElement = first.getHtml().get();
        let secondElement = second.getHtml().get();

        expect(firstElement.getAttribute("draggable")).toBe("true");
        expect(secondElement.getAttribute("draggable")).toBe("true");
    });

    it("unregisters dnd subtree when removing detached palette children", () => {
        let frame = new Frame();
        let palettes = new Palettes();
        let slot = new Slot();

        palettes.add(slot);
        frame.add(palettes);

        let engine = frame.getUI().getDragEngine();
        let dropzone = palettes.getHtml().get().querySelector("[data-dnd-dropzone]");

        expect(engine.contexts.has(dropzone)).toBe(true);
        expect(slot.draggableFormat).toBe("slot-root");

        frame.removeComponent(palettes);

        expect(engine.contexts.has(dropzone)).toBe(false);
        expect(slot.draggableFormat).toBeUndefined();

        frame.add(palettes);
        let restoredDropzone = palettes.getHtml().get().querySelector("[data-dnd-dropzone]");

        expect(engine.contexts.has(restoredDropzone)).toBe(true);
        expect(slot.draggableFormat).toBe("slot-root");

        engine.unregisterFrame(frame);
    });

    it("rebuilds inserted palette template and keeps slot dnd attached", () => {
        let palettes = new Palettes();
        let slot = new Slot();
        let mount = document.createElement("div");
        let alternateTemplate = createRoleTemplate({
            html: `
                <div class="custom-palettes" data-ym-role="panel-root">
                    <button data-ym-role="panel-expand-trigger"></button>
                    <button data-ym-role="panel-collapse-trigger"></button>
                    <button data-ym-role="panel-minimize-trigger"></button>
                    <section class="custom-slots"
                             data-ym-role="panel-slots"
                             data-dnd-dropzone="slots"
                             data-dnd-role="default"></section>
                </div>
            `,
            roles: {
                default: '[data-ym-role="panel-slots"]'
            },
            defaultRole: "default",
            requiredRoles: [
                "panel-root",
                "panel-slots",
                "panel-expand-trigger",
                "panel-collapse-trigger",
                "panel-minimize-trigger"
            ]
        });

        slot.setId("slot-a");
        palettes.add(slot);
        mount.appendChild(palettes.getHtml().get());
        document.body.appendChild(mount);
        palettes.insertToDocument();

        let engine = palettes.getUI().getDragEngine();
        let oldRoot = document.getElementById(palettes.getId());
        let oldDropzone = oldRoot.querySelector("[data-dnd-dropzone]");

        expect(engine.contexts.has(oldDropzone)).toBe(true);
        expect(slot.draggableFormat).toBe("slot-root");

        palettes.setRoleTemplate(alternateTemplate);

        let newRoot = document.getElementById(palettes.getId());
        let newDropzone = newRoot.querySelector("[data-dnd-dropzone]");

        expect(newRoot).not.toBe(oldRoot);
        expect(newRoot.classList.contains("custom-palettes")).toBe(true);
        expect(newDropzone.classList.contains("custom-slots")).toBe(true);
        expect(newDropzone.querySelector("#slot-a")).toBe(slot.getHtml().get());
        expect(engine.contexts.has(oldDropzone)).toBe(false);
        expect(engine.contexts.has(newDropzone)).toBe(true);
        expect(slot.draggableFormat).toBe("slot-root");

        palettes.removeFromDocument();
        mount.remove();
    });

});
