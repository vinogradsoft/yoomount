import {describe, expect, it} from "vitest";
import {createExternalPluginInstance} from "../../src/bus/ExternalPluginEntryRuntime.js";

describe("ExternalPluginEntryRuntime", () => {

    it("creates a live plugin instance through createPlugin for manifest-backed entries", () => {
        let definition = {
            pluginId: "plug.viewer",
            manifest: {
                identity: {
                    id: "plug.viewer"
                }
            }
        };
        let instance = createExternalPluginInstance({
            createPlugin(context) {
                expect(context.pluginId).toBe("plug.viewer");
                expect(context.definition.pluginId).toBe("plug.viewer");
                expect(context.manifest.identity.id).toBe("plug.viewer");
                return {
                    getName() {
                        return "plug.viewer";
                    }
                };
            }
        }, {
            pluginId: "plug.viewer",
            definition: definition,
            event: {
                meta: {
                    pluginId: "plug.viewer"
                }
            }
        });

        expect(instance.getName()).toBe("plug.viewer");
        expect(instance.definitionDescriptor).toMatchObject({
            pluginId: "plug.viewer"
        });
    });

    it("assigns requested runtime instance id to created plugin instances", () => {
        let instance = createExternalPluginInstance({
            createPlugin(context) {
                expect(context.pluginId).toBe("TabbedPane");
                expect(context.instanceId).toBe("rightTabs");
                expect(context.registerMeta.instanceId).toBe("rightTabs");
                return {
                    getName() {
                        return "TabbedPane";
                    }
                };
            }
        }, {
            pluginId: "TabbedPane",
            definition: {
                pluginId: "TabbedPane",
                runtime: {
                    lazyLoad: true,
                    instanceName: "rightTabs"
                },
                registerMeta: {
                    pluginId: "TabbedPane",
                    instanceId: "rightTabs"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            },
            event: {
                meta: {
                    pluginId: "TabbedPane",
                    instanceId: "rightTabs"
                }
            }
        });

        expect(instance.getName()).toBe("TabbedPane");
        expect(instance.getInstanceId()).toBe("rightTabs");
        expect(instance.definitionDescriptor.runtime.instanceName).toBe("rightTabs");
    });

    it("rejects entries without createPlugin", () => {
        expect(() => createExternalPluginInstance({
            getName() {
                return "plug.viewer";
            }
        }, {
            pluginId: "plug.viewer",
            definition: {
                pluginId: "plug.viewer",
                manifest: {
                    identity: {
                        id: "plug.viewer"
                    }
                }
            }
        })).toThrow('Plugin "plug.viewer" must export createPlugin()');
    });

});
