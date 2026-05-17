import {describe, expect, it} from "vitest";
import PluginAssemblyRegistry from "../../src/bus/PluginAssemblyRegistry.js";

describe("PluginAssemblyRegistry", () => {

    it("stores normalized plugin assembly entries by plugin id", () => {
        let registry = new PluginAssemblyRegistry();

        registry.replaceAll([{
            pluginId: "plug.viewer",
            activation: {
                eager: false
            },
            presentation: {
                placementArea: "palettes"
            },
            menus: [{
                path: "Window/Viewer"
            }],
            overrides: {
                runtime: {
                    lazyLoad: true
                }
            }
        }]);

        expect(registry.getEntry("plug.viewer")).toEqual({
            pluginId: "plug.viewer",
            instanceId: null,
            target: {
                pluginId: "plug.viewer",
                instanceId: null
            },
            activation: {
                eager: false
            },
            presentation: {
                placementArea: "palettes"
            },
            menus: [{
                path: "Window/Viewer"
            }],
            overrides: {
                runtime: {
                    lazyLoad: true
                }
            }
        });
        expect(registry.getEntries()).toHaveLength(1);
    });

    it("keeps repeated plugin id entries separated by runtime target", () => {
        let registry = new PluginAssemblyRegistry([{
            pluginId: "GenericPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            presentation: {
                placementArea: "palettes"
            }
        }, {
            pluginId: "GenericPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            },
            presentation: {
                placementArea: "instruments"
            }
        }]);

        expect(registry.getEntry("GenericPanel")).toBe(null);
        expect(registry.getEntriesByPluginId("GenericPanel")).toHaveLength(2);
        expect(registry.getEntriesByPluginId("GenericPanel").map((entry) => entry.presentation.placementArea)).toEqual([
            "palettes",
            "instruments"
        ]);
        expect(registry.getEntry({
            pluginId: "GenericPanel",
            instanceId: "rightPanel"
        })).toMatchObject({
            pluginId: "GenericPanel",
            instanceId: "rightPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            },
            presentation: {
                placementArea: "instruments"
            }
        });
    });

    it("indexes target-only entries by their runtime target", () => {
        let registry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            presentation: {
                placementArea: "palettes"
            }
        }]);

        expect(registry.getEntry({
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            }
        })).toMatchObject({
            pluginId: "GenericPanel",
            instanceId: "leftPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            presentation: {
                placementArea: "palettes"
            }
        });
        expect(registry.getEntriesByPluginId("GenericPanel")).toHaveLength(1);
    });

    it("rejects top-level placement on assembly entries", () => {
        expect(() => new PluginAssemblyRegistry([{
            pluginId: "LegacyPanel",
            placementArea: "palettes"
        }])).toThrow("Plugin assembly placement must be declared as presentation.placementArea");
    });

    it("rejects entries with inconsistent runtime targets", () => {
        expect(() => new PluginAssemblyRegistry([{
            pluginId: "GenericPanel",
            target: {
                pluginId: "OtherPanel",
                instanceId: "leftPanel"
            }
        }])).toThrow("Plugin assembly target.pluginId must match pluginId");

        expect(() => new PluginAssemblyRegistry([{
            pluginId: "GenericPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            overrides: {
                runtime: {
                    instanceName: "rightPanel"
                }
            }
        }])).toThrow("Plugin assembly instance identity fields must agree");
    });

});
