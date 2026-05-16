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

    it("ignores legacy top-level placement on assembly entries", () => {
        let registry = new PluginAssemblyRegistry([{
            pluginId: "LegacyPanel",
            placementArea: "palettes"
        }]);

        let entry = registry.getEntry("LegacyPanel");

        expect(entry).toMatchObject({
            pluginId: "LegacyPanel",
            presentation: {}
        });
        expect(entry).not.toHaveProperty("placementArea");
    });

});
