import {describe, expect, it} from "vitest";
import DomBoundExternalPlugin from "../../src/bus/DomBoundExternalPlugin.js";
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
                    target: {
                        pluginId: "plug.viewer",
                        instanceId: null
                    }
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
                expect(context.registerMeta.target.instanceId).toBe("rightTabs");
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
                    instanceId: "rightTabs"
                },
                registerMeta: {
                    target: {
                        pluginId: "TabbedPane",
                        instanceId: "rightTabs"
                    }
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            },
            event: {
                meta: {
                    target: {
                        pluginId: "TabbedPane",
                        instanceId: "rightTabs"
                    }
                }
            }
        });

        expect(instance.getName()).toBe("TabbedPane");
        expect(instance.getInstanceId()).toBe("rightTabs");
        expect(instance.definitionDescriptor.runtime.instanceId).toBe("rightTabs");
    });

    it("makes runtime-assigned instance id visible to DomBoundExternalPlugin helpers", () => {
        let instance = createExternalPluginInstance({
            createPlugin(context) {
                expect(context.instanceId).toBe("rightPanel");
                return new DomBoundExternalPlugin({
                    pluginId: "ExternalPanel",
                    html: "<section></section>"
                });
            }
        }, {
            pluginId: "ExternalPanel",
            definition: {
                pluginId: "ExternalPanel",
                runtime: {
                    lazyLoad: true,
                    instanceId: "rightPanel"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            },
            event: {
                meta: {
                    target: {
                        pluginId: "ExternalPanel",
                        instanceId: "rightPanel"
                    }
                }
            }
        });

        expect(instance.getInstanceId()).toBe("rightPanel");
        expect(instance.getTargetMeta()).toEqual({
            pluginId: "ExternalPanel",
            instanceId: "rightPanel"
        });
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
