import {describe, expect, it} from "vitest";
import {
    createPluginRuntimeDebugApi,
    syncPluginRuntimeDebugApi
} from "../../src/bootstrap/PluginRuntimeDebugApi.js";

function createPlugin({
    name,
    type = "visible",
    accept = {},
    subscribe = {},
    publish = {},
    runtimeProfile = null
} = {}) {
    return {
        getName() {
            return name;
        },
        getType() {
            return type;
        },
        getTransportMessageDescriptors() {
            return {
                accept,
                publish,
                subscribe
            };
        },
        getRuntimeProfile() {
            return runtimeProfile;
        }
    };
}

describe("PluginRuntimeDebugApi", () => {

    it("exposes grouped plugin runtime/lifecycle inspection", () => {
        let tabbedPane = createPlugin({
            name: "TabbedPane",
            runtimeProfile: "dom-bound",
            accept: {
                WORKSPACE_OPEN_CONTEXT() {
                }
            },
            subscribe: {
                REGISTER_COMPLETE: {}
            },
            publish: {
                WORKSPACE_CONTEXT_OPENED: {}
            }
        });
        let pluginLoader = {
            id: "loader"
        };
        let runtimeCoordinator = {
            id: "runtime-coordinator"
        };
        let capabilityResolver = {
            id: "capability-resolver"
        };
        let instanceResolver = {
            resolve(ref) {
                return ref != null && ref.pluginId === "TabbedPane" ? tabbedPane : null;
            }
        };
        let referenceResolver = {
            describe(pluginId) {
                return pluginId === "TabbedPane"
                    ? {
                        pluginId: "TabbedPane"
                    }
                    : null;
            }
        };
        let pluginRegistry = {
            id: "plugin-registry"
        };
        let definitionRegistry = {
            getDefinition(name) {
                return name === "TabbedPane"
                    ? {
                        pluginId: "TabbedPane",
                        transport: {
                            accept: {
                                WORKSPACE_OPEN_CONTEXT: {}
                            },
                            publish: {
                                WORKSPACE_CONTEXT_OPENED: {}
                            },
                            subscribe: {
                                REGISTER_COMPLETE: {}
                            }
                        }
                    }
                    : null;
            }
        };
        let instanceRegistry = {
            getInstances() {
                return [tabbedPane];
            },
            getInstanceById() {
                return null;
            },
            getInstanceByPluginId(name) {
                return name === "TabbedPane" ? tabbedPane : null;
            }
        };
        let bus = {
            getPluginDefinitionRegistry() {
                return definitionRegistry;
            },
            getPluginInstanceRegistry() {
                return instanceRegistry;
            },
            getPluginInstanceResolver() {
                return instanceResolver;
            },
            getCapabilityResolver() {
                return capabilityResolver;
            },
            getPluginReferenceResolver() {
                return referenceResolver;
            },
            getPluginRegistry() {
                return pluginRegistry;
            },
            getPluginLoader() {
                return pluginLoader;
            },
            getPluginRuntimeCoordinator() {
                return runtimeCoordinator;
            }
        };
        let api = createPluginRuntimeDebugApi(() => ({
            bus: bus
        }));

        expect(api.getBus()).toBe(bus);
        expect(api.getPluginDefinitionRegistry()).toBe(definitionRegistry);
        expect(api.getPluginInstanceRegistry()).toBe(instanceRegistry);
        expect(api.getPluginInstanceResolver()).toBe(instanceResolver);
        expect(api.getCapabilityResolver()).toBe(capabilityResolver);
        expect(api.getPluginReferenceResolver()).toBe(referenceResolver);
        expect(api.getPluginRegistry()).toBe(pluginRegistry);
        expect(api.getPluginLoader()).toBe(pluginLoader);
        expect(api.getRuntimeCoordinator()).toBe(runtimeCoordinator);
        expect(api.getPluginDefinition("TabbedPane")).toMatchObject({
            pluginId: "TabbedPane"
        });
        expect(api.describePluginReference("TabbedPane")).toEqual({
            pluginId: "TabbedPane"
        });
        expect(api.resolvePluginInstance({
            pluginId: "TabbedPane"
        })).toBe(tabbedPane);
        expect(api.describePlugin({
            pluginId: "TabbedPane"
        })).toEqual({
            pluginId: "TabbedPane",
            instanceId: null,
            pluginType: "visible",
            runtimeState: "active",
            ready: null,
            transport: {
                accept: ["WORKSPACE_OPEN_CONTEXT"],
                subscribe: ["REGISTER_COMPLETE"],
                publish: ["WORKSPACE_CONTEXT_OPENED"]
            },
            lifecycle: {
                profile: "dom-bound",
                defaultProfile: "dom-bound",
                supportedProfiles: [],
                acceptingMessages: null,
                subscriptionsEnabled: null
            }
        });
        expect(api.listPlugins()).toEqual([{
            pluginId: "TabbedPane",
            instanceId: null,
            pluginType: "visible",
            runtimeState: "active",
            ready: null,
            transport: {
                accept: ["WORKSPACE_OPEN_CONTEXT"],
                subscribe: ["REGISTER_COMPLETE"],
                publish: ["WORKSPACE_CONTEXT_OPENED"]
            },
            lifecycle: {
                profile: "dom-bound",
                defaultProfile: "dom-bound",
                supportedProfiles: [],
                acceptingMessages: null,
                subscriptionsEnabled: null
            }
        }]);
    });

    it("syncs the grouped plugins namespace against the bootstrap debug root", () => {
        let target = {
            __CH_BOOTSTRAP_DEBUG__: {}
        };
        let runtime = {
            bus: {
                getPluginDefinitionRegistry() {
                    return {
                        getDefinition() {
                            return null;
                        }
                    };
                },
                getPluginInstanceRegistry() {
                    return {
                        getInstances() {
                            return [];
                        },
                        getInstanceById() {
                            return null;
                        },
                        getInstanceByPluginId() {
                            return null;
                        }
                    };
                },
                getPluginInstanceResolver() {
                    return {
                        resolve() {
                            return null;
                        }
                    };
                },
                getCapabilityResolver() {
                    return null;
                },
                getPluginReferenceResolver() {
                    return null;
                }
            }
        };

        syncPluginRuntimeDebugApi(target, () => runtime);
        expect(target.__CH_BOOTSTRAP_DEBUG__.plugins).toBeTruthy();
        expect(target.__CH_BOOTSTRAP_DEBUG__.plugins.getRuntime()).toBe(runtime);

        syncPluginRuntimeDebugApi(target, () => null);
        expect(target.__CH_BOOTSTRAP_DEBUG__.plugins).toBeUndefined();
    });

});
