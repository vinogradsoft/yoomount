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
            placementArea: "palettes",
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
            activation: {
                eager: false
            },
            placementArea: "palettes",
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

});
