import {describe, expect, it} from "vitest";
import PluginDefinitionCatalog from "../../src/bootstrap/PluginDefinitionCatalog.js";

describe("PluginDefinitionCatalog", () => {

    it("keeps repeated plugin definitions scoped by runtime instance id", () => {
        let catalog = new PluginDefinitionCatalog([{
            pluginId: "TabbedPane",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceName: "leftTabs"
            },
            self: {
                src: "dist/tabbed-pane.js",
                type: "module"
            },
            transport: {
                accept: {
                    SELECT_TAB: {
                        family: "command",
                        room: "workspace.left.tabs"
                    }
                },
                publish: {},
                subscribe: {}
            }
        }, {
            pluginId: "TabbedPane",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceName: "rightTabs"
            },
            self: {
                src: "dist/tabbed-pane.js",
                type: "module"
            },
            transport: {
                accept: {
                    SELECT_TAB: {
                        family: "command",
                        room: "workspace.right.tabs"
                    }
                },
                publish: {},
                subscribe: {}
            }
        }]);

        expect(catalog.getDefinitions()).toHaveLength(2);
        expect(catalog.getDefinitionsByPluginId("TabbedPane")).toHaveLength(2);
        expect(catalog.getDefinition("TabbedPane")).toBe(null);
        expect(() => catalog.requireDefinition("TabbedPane")).toThrow(
            'Plugin definition "TabbedPane" is ambiguous in the catalog; use instanceId'
        );
        expect(catalog.getDefinition({
            pluginId: "TabbedPane",
            instanceId: "rightTabs"
        })).toMatchObject({
            pluginId: "TabbedPane",
            runtime: {
                instanceName: "rightTabs"
            },
            transport: {
                accept: {
                    SELECT_TAB: {
                        room: "workspace.right.tabs"
                    }
                }
            }
        });
    });

});
