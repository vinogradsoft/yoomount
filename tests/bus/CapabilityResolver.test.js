import {describe, expect, it} from "vitest";
import CapabilityResolver from "../../src/bus/CapabilityResolver.js";
import {resolveRequiredCapabilities} from "../../src/bus/PluginCapabilityDescriptor.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";

function createDefinition({
    pluginId,
    instanceName = null,
    type = "hidden",
    lazyLoad = false,
    deferredEndpointAllowed = false,
    capabilities = []
}) {
    return {
        pluginId: pluginId,
        pluginType: type,
        runtime: {
            lazyLoad: lazyLoad,
            deferredEndpointAllowed: deferredEndpointAllowed,
            instanceName: instanceName
        },
        transport: {
            accept: {},
            publish: [],
            subscribe: []
        },
        registerMeta: {
            target: {
                pluginId: pluginId
            },
            self: {
                src: "dist/" + pluginId + ".js",
                type: "module"
            }
        },
        manifest: {
            capabilities: capabilities,
            requires: {
                capabilities: [],
                optionalCapabilities: []
            }
        }
    };
}

function createPlugin({
    pluginId,
    instanceId = null,
    type = "hidden",
    ready = true,
    api = null
}) {
    return {
        getName() {
            return pluginId;
        },
        getInstanceId() {
            return instanceId;
        },
        getType() {
            return type;
        },
        isReady() {
            return ready;
        },
        getCapabilityApi(capabilityName) {
            if (api == null) {
                return null;
            }

            return Object.prototype.hasOwnProperty.call(api, capabilityName)
                ? api[capabilityName]
                : null;
        }
    };
}

describe("CapabilityResolver", () => {

    it("describes active and deferred capability providers from definition and runtime state", () => {
        let definitionRegistry = new PluginDefinitionRegistry([
            createDefinition({
                pluginId: "workspace.tabbed-pane",
                type: "visible",
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context", "select-context"]
                }]
            }),
            createDefinition({
                pluginId: "workspace.lazy-preview",
                type: "visible",
                lazyLoad: true,
                deferredEndpointAllowed: true,
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context", "select-context"]
                }]
            })
        ]);
        let instanceRegistry = new PluginInstanceRegistry();
        instanceRegistry.register(createPlugin({
            pluginId: "workspace.tabbed-pane",
            instanceId: "workspace.tabbed-pane#1",
            type: "visible",
            api: {
                "workspace-host": {
                    openContext() {
                    }
                }
            }
        }));
        let resolver = new CapabilityResolver(definitionRegistry, new PluginInstanceResolver(instanceRegistry), {
            getByPluginId(pluginId) {
                return pluginId === "workspace.lazy-preview"
                    ? {
                        pluginId: pluginId,
                        definitionState: "declared",
                        endpointState: "detached",
                        activationState: "idle",
                        ready: false
                    }
                    : null;
            }
        });

        expect(resolver.describe("workspace-host", {
            requireReady: false,
            allowDeferred: true
        })).toEqual([{
            capability: {
                name: "workspace-host",
                scope: "global",
                actions: ["open-context", "select-context"]
            },
            provider: {
                pluginId: "workspace.tabbed-pane",
                instanceId: "workspace.tabbed-pane#1",
                state: "active",
                visual: true
            },
            ready: true,
            deferred: false
        }, {
            capability: {
                name: "workspace-host",
                scope: "global",
                actions: ["open-context", "select-context"]
            },
            provider: {
                pluginId: "workspace.lazy-preview",
                instanceId: null,
                state: "deferred",
                visual: true
            },
            ready: false,
            deferred: true
        }]);
    });

    it("keeps deferred capability providers scoped when one repeated plugin id instance is already live", () => {
        let definitionRegistry = new PluginDefinitionRegistry([
            createDefinition({
                pluginId: "style.panel",
                instanceName: "leftStylePanel",
                lazyLoad: true,
                deferredEndpointAllowed: true,
                capabilities: [{
                    name: "style-control",
                    scope: "workspace",
                    room: "workspace.left",
                    actions: ["set-color"]
                }]
            }),
            createDefinition({
                pluginId: "style.panel",
                instanceName: "rightStylePanel",
                lazyLoad: true,
                deferredEndpointAllowed: true,
                capabilities: [{
                    name: "style-control",
                    scope: "workspace",
                    room: "workspace.right",
                    actions: ["set-color"]
                }]
            })
        ]);
        let instanceRegistry = new PluginInstanceRegistry();
        let api = {
            setColor() {
            }
        };
        instanceRegistry.register(createPlugin({
            pluginId: "style.panel",
            instanceId: "leftStylePanel",
            api: {
                "style-control": api
            }
        }));
        let resolver = new CapabilityResolver(definitionRegistry, new PluginInstanceResolver(instanceRegistry), {
            getByInstanceId(instanceId) {
                return instanceId === "rightStylePanel"
                    ? {
                        pluginId: "style.panel",
                        instanceId: "rightStylePanel",
                        definitionState: "deferred",
                        endpointState: "deferred",
                        activationState: "idle",
                        ready: false
                    }
                    : null;
            },
            getByPluginId() {
                return null;
            }
        });

        expect(resolver.describe("style-control", {
            requireReady: false,
            allowDeferred: true
        })).toEqual([{
            capability: {
                name: "style-control",
                scope: "workspace",
                room: "workspace.left",
                actions: ["set-color"]
            },
            provider: {
                pluginId: "style.panel",
                instanceId: "leftStylePanel",
                state: "active",
                visual: false
            },
            ready: true,
            deferred: false
        }, {
            capability: {
                name: "style-control",
                scope: "workspace",
                room: "workspace.right",
                actions: ["set-color"]
            },
            provider: {
                pluginId: "style.panel",
                instanceId: "rightStylePanel",
                state: "deferred",
                visual: false
            },
            ready: false,
            deferred: true
        }]);
    });

    it("resolves a live capability api and honors preference filters", () => {
        let definitionRegistry = new PluginDefinitionRegistry([
            createDefinition({
                pluginId: "workspace.a",
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context"]
                }]
            }),
            createDefinition({
                pluginId: "workspace.b",
                capabilities: [{
                    name: "workspace-host",
                    scope: "global",
                    actions: ["open-context"]
                }]
            })
        ]);
        let instanceRegistry = new PluginInstanceRegistry();
        let apiA = {
            openContext() {
            }
        };
        let apiB = {
            openContext() {
            }
        };
        instanceRegistry.register(createPlugin({
            pluginId: "workspace.a",
            instanceId: "workspace.a#1",
            api: {
                "workspace-host": apiA
            }
        }));
        instanceRegistry.register(createPlugin({
            pluginId: "workspace.b",
            instanceId: "workspace.b#1",
            api: {
                "workspace-host": apiB
            }
        }));
        let resolver = new CapabilityResolver(definitionRegistry, new PluginInstanceResolver(instanceRegistry));

        expect(resolver.resolve("workspace-host", {
            preferPluginId: "workspace.b"
        })).toEqual({
            capability: {
                name: "workspace-host",
                scope: "global",
                actions: ["open-context"]
            },
            provider: {
                pluginId: "workspace.b",
                instanceId: "workspace.b#1",
                state: "active",
                visual: false
            },
            ready: true,
            deferred: false,
            api: apiB
        });
        let ambiguousError = null;
        try {
            resolver.resolve("workspace-host");
        } catch (error) {
            ambiguousError = error;
        }

        expect(ambiguousError).toMatchObject({
            code: "CAPABILITY_AMBIGUOUS",
            capabilityName: "workspace-host",
            matches: [{
                pluginId: "workspace.a",
                instanceId: "workspace.a#1"
            }, {
                pluginId: "workspace.b",
                instanceId: "workspace.b#1"
            }]
        });
    });

    it("resolves requirement objects by inherited room when providers repeat a capability", () => {
        let definitionRegistry = new PluginDefinitionRegistry([
            createDefinition({
                pluginId: "style.panel",
                instanceName: "leftStylePanel",
                capabilities: [{
                    name: "style-control",
                    scope: "room",
                    room: "workspace.left",
                    actions: ["set-color"]
                }]
            }),
            createDefinition({
                pluginId: "style.panel",
                instanceName: "rightStylePanel",
                capabilities: [{
                    name: "style-control",
                    scope: "room",
                    room: "workspace.right",
                    actions: ["set-color"]
                }]
            })
        ]);
        let leftApi = {
            setColor() {
            }
        };
        let rightApi = {
            setColor() {
            }
        };
        let instanceRegistry = new PluginInstanceRegistry();
        instanceRegistry.register(createPlugin({
            pluginId: "style.panel",
            instanceId: "leftStylePanel",
            api: {
                "style-control": leftApi
            }
        }));
        instanceRegistry.register(createPlugin({
            pluginId: "style.panel",
            instanceId: "rightStylePanel",
            api: {
                "style-control": rightApi
            }
        }));
        let consumerDefinition = {
            pluginId: "style.consumer",
            runtime: {
                room: "workspace.right"
            },
            manifest: {
                requires: {
                    capabilities: [{
                        name: "style-control",
                        scope: "room"
                    }],
                    optionalCapabilities: []
                }
            }
        };
        let requirement = resolveRequiredCapabilities(consumerDefinition)[0];
        let resolver = new CapabilityResolver(definitionRegistry, new PluginInstanceResolver(instanceRegistry));

        expect(requirement).toEqual({
            name: "style-control",
            scope: "room",
            room: "workspace.right"
        });
        expect(resolver.describe(requirement).map((descriptor) => descriptor.provider.instanceId)).toEqual([
            "rightStylePanel"
        ]);
        expect(resolver.resolve(requirement)).toMatchObject({
            capability: {
                name: "style-control",
                scope: "room",
                room: "workspace.right",
                actions: ["set-color"]
            },
            provider: {
                pluginId: "style.panel",
                instanceId: "rightStylePanel",
                state: "active",
                visual: false
            },
            ready: true,
            deferred: false,
            api: rightApi
        });
    });

    it("reports not ready when the capability exists but only deferred or not-ready providers match", () => {
        let definitionRegistry = new PluginDefinitionRegistry([
            createDefinition({
                pluginId: "planning.lazy",
                lazyLoad: true,
                capabilities: [{
                    name: "planning-service",
                    scope: "global",
                    actions: ["execute-plan"]
                }]
            }),
            createDefinition({
                pluginId: "planning.busy",
                capabilities: [{
                    name: "planning-service",
                    scope: "workspace",
                    actions: ["execute-plan"]
                }]
            })
        ]);
        let instanceRegistry = new PluginInstanceRegistry();
        instanceRegistry.register(createPlugin({
            pluginId: "planning.busy",
            instanceId: "planning.busy#1",
            ready: false,
            api: {
                "planning-service": {
                    executePlan() {
                    }
                }
            }
        }));
        let resolver = new CapabilityResolver(definitionRegistry, new PluginInstanceResolver(instanceRegistry), {
            getByPluginId(pluginId) {
                return pluginId === "planning.lazy"
                    ? {
                        pluginId: pluginId,
                        definitionState: "declared",
                        endpointState: "detached",
                        activationState: "idle",
                        ready: false
                    }
                    : null;
            }
        });

        expect(resolver.resolve("planning-service", {
            scope: "global"
        })).toBe(null);
        let globalError = null;
        try {
            resolver.require("planning-service", {
                scope: "global"
            });
        } catch (error) {
            globalError = error;
        }

        let workspaceError = null;
        try {
            resolver.require("planning-service", {
                scope: "workspace"
            });
        } catch (error) {
            workspaceError = error;
        }

        expect(globalError).toMatchObject({
            code: "CAPABILITY_NOT_READY",
            capabilityName: "planning-service"
        });
        expect(workspaceError).toMatchObject({
            code: "CAPABILITY_NOT_READY",
            capabilityName: "planning-service"
        });
    });

});
