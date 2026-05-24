// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Instruments from "../../src/components/Instruments.js";
import TopBar from "../../src/components/TopBar.js";
import InstrumentsTransportAdapter from "../../src/components/transport/InstrumentsTransportAdapter.js";
import {INSTRUMENTS_TOGGLE_PLUGIN} from "../../src/bus/PlatformUiMessageNames.js";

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
