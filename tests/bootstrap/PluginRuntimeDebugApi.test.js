import {describe, expect, it} from "vitest";
import {
    createPluginRuntimeDebugApi,
    syncPluginRuntimeDebugApi
} from "../../src/bootstrap/PluginRuntimeDebugApi.js";
import CapabilityResolver from "../../src/bus/CapabilityResolver.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";

function createPlugin({
    name,
    pluginId = null,
    instanceId = null,
    room = null,
    type = "visible",
    accept = {},
    subscribe = {},
    publish = {},
    transportHandlers = {
        accept: {},
        subscribe: {}
    },
    runtimeProfile = null,
    capabilities = [],
    definition = null
} = {}) {
    return {
        getPluginId() {
            return pluginId || name;
        },
        getName() {
            return name;
        },
        getInstanceId() {
            return instanceId;
        },
        getRuntimeRoom() {
            return room;
        },
        getType() {
            return type;
        },
        getDefinitionDescriptor() {
            return definition;
        },
        getTransportMessageDescriptors() {
            return {
                accept,
                publish,
                subscribe
            };
        },
        getTransportHandlers() {
            return transportHandlers;
        },
        getRuntimeProfile() {
            return runtimeProfile;
        },
        getCapabilityDeclarations() {
            return capabilities;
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
            transportHandlers: {
                accept: {
                    WORKSPACE_OPEN_CONTEXT() {
                    }
                },
                subscribe: {
                    REGISTER_COMPLETE() {
                    }
                }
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
            room: null,
            pluginType: "visible",
            runtimeState: "active",
            ready: null,
            transport: {
                accept: ["WORKSPACE_OPEN_CONTEXT"],
                subscribe: ["REGISTER_COMPLETE"],
                publish: ["WORKSPACE_CONTEXT_OPENED"]
            },
            transportDescriptors: {
                accept: {
                    WORKSPACE_OPEN_CONTEXT: {
                        deferredPolicy: "buffer"
                    }
                },
                subscribe: {
                    REGISTER_COMPLETE: {
                        scope: "exact"
                    }
                },
                publish: {
                    WORKSPACE_CONTEXT_OPENED: {}
                }
            },
            transportHandlerCoverage: {
                complete: true,
                missingCount: 0,
                extraCount: 0,
                accept: {
                    declared: ["WORKSPACE_OPEN_CONTEXT"],
                    handlers: ["WORKSPACE_OPEN_CONTEXT"],
                    missing: [],
                    extra: [],
                    complete: true
                },
                subscribe: {
                    declared: ["REGISTER_COMPLETE"],
                    handlers: ["REGISTER_COMPLETE"],
                    missing: [],
                    extra: [],
                    complete: true
                }
            },
            capabilities: [],
            requirements: {
                required: [],
                optional: []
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
            room: null,
            pluginType: "visible",
            runtimeState: "active",
            ready: null,
            transport: {
                accept: ["WORKSPACE_OPEN_CONTEXT"],
                subscribe: ["REGISTER_COMPLETE"],
                publish: ["WORKSPACE_CONTEXT_OPENED"]
            },
            transportDescriptors: {
                accept: {
                    WORKSPACE_OPEN_CONTEXT: {
                        deferredPolicy: "buffer"
                    }
                },
                subscribe: {
                    REGISTER_COMPLETE: {
                        scope: "exact"
                    }
                },
                publish: {
                    WORKSPACE_CONTEXT_OPENED: {}
                }
            },
            transportHandlerCoverage: {
                complete: true,
                missingCount: 0,
                extraCount: 0,
                accept: {
                    declared: ["WORKSPACE_OPEN_CONTEXT"],
                    handlers: ["WORKSPACE_OPEN_CONTEXT"],
                    missing: [],
                    extra: [],
                    complete: true
                },
                subscribe: {
                    declared: ["REGISTER_COMPLETE"],
                    handlers: ["REGISTER_COMPLETE"],
                    missing: [],
                    extra: [],
                    complete: true
                }
            },
            capabilities: [],
            requirements: {
                required: [],
                optional: []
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

    it("shows instance-specific rooms, transport descriptors and capabilities for repeated plugin ids", () => {
        function createTabsDefinition(room) {
            return {
                pluginId: "GenericTabs",
                pluginType: "visible",
                runtime: {
                    room: room
                },
                manifest: {
                    identity: {
                        id: "GenericTabs"
                    },
                    runtime: {
                        visual: true,
                        room: room
                    },
                    transport: {
                        accept: {
                            SELECT_TAB: {
                                family: "command",
                                room: room
                            }
                        },
                        publish: {},
                        subscribe: {}
                    },
                    capabilities: [{
                        name: "tab-surface",
                        scope: "room",
                        room: room,
                        actions: ["inspect"]
                    }],
                    requires: {
                        capabilities: [{
                            name: "selection-provider",
                            scope: "room"
                        }],
                        optionalCapabilities: [{
                            name: "theme-registry",
                            scope: "global"
                        }]
                    }
                }
            };
        }

        let left = createPlugin({
            name: "leftTabs",
            pluginId: "GenericTabs",
            instanceId: "leftTabs",
            room: "workspace.left.tabs",
            definition: createTabsDefinition("workspace.left.tabs")
        });
        let right = createPlugin({
            name: "rightTabs",
            pluginId: "GenericTabs",
            instanceId: "rightTabs",
            room: "workspace.right.tabs",
            definition: createTabsDefinition("workspace.right.tabs")
        });
        let plugins = [left, right];
        let instanceResolver = {
            resolve(ref) {
                if (ref != null && ref.instanceId != null) {
                    return plugins.find((plugin) => plugin.getInstanceId() === ref.instanceId) || null;
                }
                return ref != null && ref.pluginId === "GenericTabs" ? left : null;
            }
        };
        let definitionRegistry = {
            getDefinition(name) {
                return name === "GenericTabs"
                    ? createTabsDefinition("stale.global.definition")
                    : null;
            }
        };
        let instanceRegistry = {
            getInstances() {
                return plugins;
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
            }
        };
        let api = createPluginRuntimeDebugApi(() => ({
            bus: bus
        }));

        expect(api.listPlugins()).toEqual([
            expect.objectContaining({
                pluginId: "GenericTabs",
                instanceId: "leftTabs",
                room: "workspace.left.tabs",
                transportDescriptors: expect.objectContaining({
                    accept: {
                        SELECT_TAB: {
                            family: "command",
                            room: "workspace.left.tabs",
                            deferredPolicy: "buffer"
                        }
                    }
                }),
                capabilities: [{
                    name: "tab-surface",
                    scope: "room",
                    room: "workspace.left.tabs",
                    actions: ["inspect"]
                }],
                requirements: {
                    required: [{
                        name: "selection-provider",
                        scope: "room",
                        room: "workspace.left.tabs"
                    }],
                    optional: [{
                        name: "theme-registry",
                        scope: "global"
                    }]
                }
            }),
            expect.objectContaining({
                pluginId: "GenericTabs",
                instanceId: "rightTabs",
                room: "workspace.right.tabs",
                transportDescriptors: expect.objectContaining({
                    accept: {
                        SELECT_TAB: {
                            family: "command",
                            room: "workspace.right.tabs",
                            deferredPolicy: "buffer"
                        }
                    }
                }),
                capabilities: [{
                    name: "tab-surface",
                    scope: "room",
                    room: "workspace.right.tabs",
                    actions: ["inspect"]
                }],
                requirements: {
                    required: [{
                        name: "selection-provider",
                        scope: "room",
                        room: "workspace.right.tabs"
                    }],
                    optional: [{
                        name: "theme-registry",
                        scope: "global"
                    }]
                }
            })
        ]);
        expect(api.listPluginInstances("GenericTabs")).toEqual([left, right]);
        expect(api.describePluginInstances("GenericTabs").map((descriptor) => descriptor.instanceId)).toEqual([
            "leftTabs",
            "rightTabs"
        ]);
        expect(api.resolvePluginInstance({
            pluginId: "GenericTabs"
        })).toBe(null);
        expect(api.describePlugin({
            pluginId: "GenericTabs"
        })).toBe(null);
        expect(api.describePluginRequirements({
            pluginId: "GenericTabs"
        })).toBe(null);
        expect(api.describePlugin({
            instanceId: "rightTabs"
        })).toMatchObject({
            pluginId: "GenericTabs",
            instanceId: "rightTabs",
            room: "workspace.right.tabs"
        });
    });

    it("does not expose ambiguous pluginId-only facade references", () => {
        let leftDefinition = {
            pluginId: "GenericTabs",
            runtime: {
                instanceId: "leftTabs"
            }
        };
        let rightDefinition = {
            pluginId: "GenericTabs",
            runtime: {
                instanceId: "rightTabs"
            }
        };
        let leftAssembly = {
            target: {
                pluginId: "GenericTabs",
                instanceId: "leftTabs"
            }
        };
        let rightAssembly = {
            target: {
                pluginId: "GenericTabs",
                instanceId: "rightTabs"
            }
        };
        let rightDescription = {
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        };
        let left = createPlugin({
            name: "leftTabs",
            pluginId: "GenericTabs",
            instanceId: "leftTabs"
        });
        let right = createPlugin({
            name: "rightTabs",
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        });
        let definitionRegistry = {
            getDefinition(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightDefinition;
                }
                return ref === "GenericTabs" ? leftDefinition : null;
            },
            getDefinitionsByPluginId(pluginId) {
                return pluginId === "GenericTabs" ? [leftDefinition, rightDefinition] : [];
            }
        };
        let assemblyRegistry = {
            getEntry(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightAssembly;
                }
                return ref === "GenericTabs" ? leftAssembly : null;
            },
            getEntriesByPluginId(pluginId) {
                return pluginId === "GenericTabs" ? [leftAssembly, rightAssembly] : [];
            }
        };
        let referenceResolver = {
            describe(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightDescription;
                }
                return ref === "GenericTabs"
                    ? {
                        pluginId: "GenericTabs",
                        instanceId: "leftTabs"
                    }
                    : null;
            }
        };
        let bus = {
            getPluginDefinitionRegistry() {
                return definitionRegistry;
            },
            getPluginAssemblyRegistry() {
                return assemblyRegistry;
            },
            getPluginReferenceResolver() {
                return referenceResolver;
            },
            getPluginInstanceRegistry() {
                return {
                    getInstances() {
                        return [left, right];
                    }
                };
            }
        };
        let api = createPluginRuntimeDebugApi(() => ({
            bus: bus
        }));

        expect(api.getPluginDefinition("GenericTabs")).toBe(null);
        expect(api.getPluginDefinition({
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        })).toBe(rightDefinition);
        expect(api.getPluginAssembly("GenericTabs")).toBe(null);
        expect(api.getPluginAssembly({
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        })).toBe(rightAssembly);
        expect(api.describePluginReference("GenericTabs")).toBe(null);
        expect(api.describePluginReference({
            pluginId: "GenericTabs",
            instanceId: "rightTabs"
        })).toBe(rightDescription);
    });

    it("uses instance-specific registry definitions when live plugins do not embed definitions", () => {
        function createTabsDefinition(instanceId, room) {
            return {
                pluginId: "GenericTabs",
                pluginType: "visible",
                runtime: {
                    instanceId: instanceId
                },
                manifest: {
                    capabilities: [{
                        name: "tab-surface",
                        scope: "room",
                        room: room,
                        actions: ["inspect"]
                    }]
                },
                transport: {
                    accept: {
                        SELECT_TAB: {
                            family: "command",
                            room: room
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            };
        }

        let leftDefinition = createTabsDefinition("leftTabs", "workspace.left.tabs");
        let rightDefinition = createTabsDefinition("rightTabs", "workspace.right.tabs");
        let left = createPlugin({
            name: "leftTabs",
            pluginId: "GenericTabs",
            instanceId: "leftTabs",
            room: "workspace.left.tabs"
        });
        let right = createPlugin({
            name: "rightTabs",
            pluginId: "GenericTabs",
            instanceId: "rightTabs",
            room: "workspace.right.tabs"
        });
        let plugins = [left, right];
        let definitionRegistry = {
            getDefinition(ref) {
                if (ref != null && typeof ref === "object" && ref.instanceId === "leftTabs") {
                    return leftDefinition;
                }
                if (ref != null && typeof ref === "object" && ref.instanceId === "rightTabs") {
                    return rightDefinition;
                }
                return null;
            }
        };
        let instanceResolver = {
            resolve(ref) {
                return ref != null && ref.instanceId != null
                    ? plugins.find((plugin) => plugin.getInstanceId() === ref.instanceId) || null
                    : null;
            }
        };
        let bus = {
            getPluginDefinitionRegistry() {
                return definitionRegistry;
            },
            getPluginInstanceRegistry() {
                return {
                    getInstances() {
                        return plugins;
                    }
                };
            },
            getPluginInstanceResolver() {
                return instanceResolver;
            }
        };
        let api = createPluginRuntimeDebugApi(() => ({
            bus: bus
        }));

        expect(api.describePlugin({
            instanceId: "rightTabs"
        })).toMatchObject({
            pluginId: "GenericTabs",
            instanceId: "rightTabs",
            transportDescriptors: {
                accept: {
                    SELECT_TAB: {
                        family: "command",
                        room: "workspace.right.tabs",
                        deferredPolicy: "buffer"
                    }
                },
                publish: {},
                subscribe: {}
            },
            capabilities: [{
                name: "tab-surface",
                scope: "room",
                room: "workspace.right.tabs",
                actions: ["inspect"]
            }]
        });
        expect(api.listPlugins().map((descriptor) => descriptor.capabilities[0].room)).toEqual([
            "workspace.left.tabs",
            "workspace.right.tabs"
        ]);
    });

    it("diagnoses capability requirements against available providers", () => {
        function createProviderDefinition(instanceId, room) {
            return {
                pluginId: "SelectionProvider",
                pluginType: "hidden",
                runtime: {
                    instanceId: instanceId,
                    room: room
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                },
                registerMeta: {
                    target: {
                        pluginId: "SelectionProvider",
                        instanceId: instanceId
                    }
                },
                manifest: {
                    capabilities: [{
                        name: "selection-provider",
                        scope: "room",
                        actions: ["read-selection"],
                        room: room
                    }],
                    requires: {
                        capabilities: [],
                        optionalCapabilities: []
                    }
                }
            };
        }

        let rightConsumer = createPlugin({
            name: "rightConsumer",
            pluginId: "SelectionConsumer",
            instanceId: "rightConsumer",
            room: "workspace.right.tabs",
            definition: {
                pluginId: "SelectionConsumer",
                pluginType: "visible",
                runtime: {
                    instanceId: "rightConsumer",
                    room: "workspace.right.tabs"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                },
                registerMeta: {
                    target: {
                        pluginId: "SelectionConsumer",
                        instanceId: "rightConsumer"
                    }
                },
                manifest: {
                    requires: {
                        capabilities: [{
                            name: "selection-provider",
                            scope: "room"
                        }],
                        optionalCapabilities: [{
                            name: "theme-registry",
                            scope: "global"
                        }]
                    }
                }
            }
        });
        let leftProvider = createPlugin({
            name: "leftProvider",
            pluginId: "SelectionProvider",
            instanceId: "leftProvider",
            room: "workspace.left.tabs",
            type: "hidden"
        });
        let rightProvider = createPlugin({
            name: "rightProvider",
            pluginId: "SelectionProvider",
            instanceId: "rightProvider",
            room: "workspace.right.tabs",
            type: "hidden"
        });
        let definitionRegistry = new PluginDefinitionRegistry([
            createProviderDefinition("leftProvider", "workspace.left.tabs"),
            createProviderDefinition("rightProvider", "workspace.right.tabs")
        ]);
        let instanceRegistry = new PluginInstanceRegistry();
        instanceRegistry.register(leftProvider);
        instanceRegistry.register(rightProvider);
        instanceRegistry.register(rightConsumer);
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let capabilityResolver = new CapabilityResolver(definitionRegistry, instanceResolver);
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
            }
        };
        let api = createPluginRuntimeDebugApi(() => ({
            bus: bus
        }));

        expect(api.describePluginRequirements({
            instanceId: "rightConsumer"
        })).toEqual({
            pluginId: "SelectionConsumer",
            instanceId: "rightConsumer",
            required: [{
                requirement: {
                    name: "selection-provider",
                    scope: "room",
                    room: "workspace.right.tabs"
                },
                status: "ready",
                providers: [{
                    capability: {
                        name: "selection-provider",
                        scope: "room",
                        actions: ["read-selection"],
                        room: "workspace.right.tabs"
                    },
                    provider: {
                        pluginId: "SelectionProvider",
                        instanceId: "rightProvider",
                        state: "active",
                        visual: false
                    },
                    ready: true,
                    deferred: false
                }]
            }],
            optional: [{
                requirement: {
                    name: "theme-registry",
                    scope: "global"
                },
                status: "missing",
                providers: []
            }]
        });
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
