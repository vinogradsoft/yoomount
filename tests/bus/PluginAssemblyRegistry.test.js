import {describe, expect, it} from "vitest";
import PluginAssemblyRegistry from "../../src/bus/PluginAssemblyRegistry.js";

describe("PluginAssemblyRegistry", () => {

    it("stores normalized plugin assembly entries by plugin id", () => {
        let registry = new PluginAssemblyRegistry();

        registry.replaceAll([{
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
        }]);

        expect(registry.getEntry("plug.viewer")).toEqual({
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
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            presentation: {
                placementArea: "palettes"
            }
        }, {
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
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            presentation: {
                placementArea: "palettes"
            }
        });
        expect(registry.getEntriesByPluginId("GenericPanel")).toHaveLength(1);
        expect(registry.getEntry({
            instanceId: "leftPanel"
        })).toMatchObject({
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            }
        });
    });

    it("rejects entries without target plugin id", () => {
        expect(() => new PluginAssemblyRegistry([{
            activation: {
                eager: true
            }
        }])).toThrow("Plugin assembly target.pluginId is required");

        let registry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        }]);

        expect(registry.getEntry({
            pluginId: "GenericPanel",
            instanceId: "rightPanel"
        })).toMatchObject({
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        });
    });

    it("rejects lookup references with split identity", () => {
        let registry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        }]);

        expect(() => registry.getEntry({
            pluginId: "OtherPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        })).toThrow("Plugin assembly reference identity must use either target or top-level fields");

        expect(() => registry.getEntry({
            instanceId: "rightPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        })).toThrow("Plugin assembly reference identity must use either target or top-level fields");
    });

    it("rejects instanceName aliases in assembly targets and references", () => {
        expect(() => new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceName: "rightPanel"
            }
        }])).toThrow("Plugin assembly target instance identity must use instanceId");

        let registry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        }]);

        expect(() => registry.getEntry({
            target: {
                pluginId: "GenericPanel",
                instanceName: "rightPanel"
            }
        })).toThrow("Plugin assembly target instance identity must use instanceId");

        expect(() => registry.getEntry({
            pluginId: "GenericPanel",
            instanceName: "rightPanel"
        })).toThrow("Plugin assembly reference instance identity must use instanceId");
    });

    it("rejects top-level placement on assembly entries", () => {
        expect(() => new PluginAssemblyRegistry([{
            target: {
                pluginId: "TopLevelPlacementPanel",
                instanceId: null
            },
            placementArea: "palettes"
        }])).toThrow("Plugin assembly placement must be declared as presentation.placementArea");
    });

    it("rejects top-level identity on assembly entries", () => {
        expect(() => new PluginAssemblyRegistry([{
            pluginId: "GenericPanel",
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            }
        }])).toThrow("Plugin assembly identity must be declared in target");
    });

    it("rejects entries with instanceName identity aliases in runtime overrides", () => {
        expect(() => new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            runtime: {
                instanceName: "leftPanel"
            }
        }])).toThrow("Plugin assembly runtime instance identity must use instanceId");

        expect(() => new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            overrides: {
                runtime: {
                    instanceName: "rightPanel"
                }
            }
        }])).toThrow("Plugin assembly overrides.runtime instance identity must use instanceId");
    });

});
