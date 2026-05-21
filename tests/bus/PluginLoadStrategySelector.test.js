import {describe, expect, it} from "vitest";
import PluginLoadStrategySelector, {
    CLASSIC_SCRIPT_PLUGIN_LOAD_STRATEGY,
    DOM_MODULE_PLUGIN_LOAD_STRATEGY
} from "../../src/bus/PluginLoadStrategySelector.js";

describe("PluginLoadStrategySelector", () => {

    it("uses classic script loading as the default strategy", () => {
        let classicStrategy = {};
        let domModuleStrategy = {};
        let selector = new PluginLoadStrategySelector(classicStrategy, domModuleStrategy);

        expect(selector.select({
            meta: {
                self: {
                    src: "dist/plugin.js"
                }
            }
        })).toEqual({
            name: CLASSIC_SCRIPT_PLUGIN_LOAD_STRATEGY,
            requestedName: CLASSIC_SCRIPT_PLUGIN_LOAD_STRATEGY,
            fallback: false,
            strategy: classicStrategy
        });
    });

    it("uses dom module loading for module self descriptors", () => {
        let classicStrategy = {};
        let domModuleStrategy = {};
        let selector = new PluginLoadStrategySelector(classicStrategy, domModuleStrategy);

        expect(selector.select({
            meta: {
                self: {
                    src: "dist/plugin.js",
                    type: "module"
                }
            }
        })).toEqual({
            name: DOM_MODULE_PLUGIN_LOAD_STRATEGY,
            requestedName: DOM_MODULE_PLUGIN_LOAD_STRATEGY,
            fallback: false,
            strategy: domModuleStrategy
        });
    });

    it("falls back to classic script loading for unknown explicit modes", () => {
        let classicStrategy = {};
        let domModuleStrategy = {};
        let selector = new PluginLoadStrategySelector(classicStrategy, domModuleStrategy);

        expect(selector.select({
            meta: {
                loader: {
                    mode: "missing-mode"
                },
                self: {
                    src: "dist/plugin.js",
                    type: "module"
                }
            }
        })).toEqual({
            name: CLASSIC_SCRIPT_PLUGIN_LOAD_STRATEGY,
            requestedName: "missing-mode",
            fallback: true,
            strategy: classicStrategy
        });
    });

});
