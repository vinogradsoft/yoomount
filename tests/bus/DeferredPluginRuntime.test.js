import {describe, expect, it, vi} from "vitest";
import BusPluginRegistry from "../../src/bus/BusPluginRegistry.js";
import BusRouter from "../../src/bus/BusRouter.js";
import DeferredPluginRuntime from "../../src/bus/DeferredPluginRuntime.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";
import {createPluginRuntimeDescriptor} from "../../src/bus/PluginRuntimeDescriptor.js";

describe("DeferredPluginRuntime", () => {

    it("creates deferred endpoints for lazy definitions, buffers accepted messages and replays them after handoff", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtimeCoordinator = {
            subscribeDeclaredMessages: vi.fn()
        };
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, runtimeCoordinator);

        router.setSender(sender);
        runtime.setSender(sender);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyPlug",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy.js",
                    type: "text/javascript"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    publish: ["PONG"],
                    subscribe: []
                }
            }
        });

        expect(definitionRegistry.getDefinition("LazyPlug")).toMatchObject({
            pluginId: "LazyPlug"
        });
        let endpoint = instanceRegistry.getInstanceByPluginId("LazyPlug");
        expect(endpoint).toBeTruthy();
        expect(createPluginRuntimeDescriptor(endpoint)).toMatchObject({
            pluginId: "LazyPlug",
            runtimeState: "deferred",
            ready: false,
            transport: {
                accept: ["PING"],
                publish: ["PONG"]
            }
        });

        router.dispatch({
            name: "PING",
            meta: {
                probe: true
            }
        });

        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    pluginId: "LazyPlug",
                    self: {
                        src: "dist/lazy.js",
                        type: "text/javascript"
                    }
                },
                priority: 1
            }
        });
        expect(runtime.getBufferedSummary("LazyPlug")).toEqual({
            bufferedCount: 1,
            bufferedNames: ["PING"]
        });
        expect(runtime.getByPluginId("LazyPlug")).toMatchObject({
            definitionState: "activating",
            endpointState: "handoff",
            activationState: "activating",
            activationTrigger: "PING",
            bufferedCount: 1
        });

        let liveHandler = vi.fn();
        let livePlugin = {
            getName() {
                return "LazyPlug";
            },
            getType() {
                return "hidden";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        PING: {}
                    },
                    publish: {
                        PONG: {}
                    },
                    subscribe: {}
                };
            },
            getTransportHandlers() {
                return {
                    accept: {
                        PING: liveHandler
                    },
                    subscribe: {}
                };
            }
        };

        registry.update(livePlugin);
        runtime.handleRegisterComplete({
            meta: {
                pluginId: "LazyPlug"
            }
        });

        expect(runtimeCoordinator.subscribeDeclaredMessages).toHaveBeenCalledWith(livePlugin);
        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: "PING",
                meta: {
                    probe: true
                }
            }
        });
        expect(runtime.getByPluginId("LazyPlug")).toMatchObject({
            pluginId: "LazyPlug",
            definitionState: "active",
            endpointState: "detached",
            activationState: "active",
            activationTrigger: null,
            bufferedCount: 0,
            ready: true
        });
    });

    it("keeps lazy definitions without direct accept routes inspectable and activates them explicitly", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, null);

        router.setSender(sender);
        runtime.setSender(sender);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyViewer",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy-viewer.js",
                    type: "module"
                }
            }
        });

        expect(definitionRegistry.getDefinition("LazyViewer")).toMatchObject({
            pluginId: "LazyViewer"
        });
        expect(instanceRegistry.getInstanceByPluginId("LazyViewer")).toBe(null);
        expect(runtime.getByPluginId("LazyViewer")).toMatchObject({
            pluginId: "LazyViewer",
            definitionState: "declared",
            endpointState: "detached",
            activationState: "idle",
            ready: false
        });

        runtime.activateDefinition({
            meta: {
                pluginId: "LazyViewer"
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    pluginId: "LazyViewer",
                    self: {
                        src: "dist/lazy-viewer.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });
        expect(runtime.getByPluginId("LazyViewer")).toMatchObject({
            definitionState: "activating",
            endpointState: "detached",
            activationState: "activating",
            activationTrigger: "explicit"
        });
    });

    it("keeps deferred endpoints for repeated plugin ids scoped by runtime instance id", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, null);

        router.setSender(sender);
        runtime.setSender(sender);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyTabs",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true,
                    instanceName: "leftTabs"
                },
                self: {
                    src: "dist/lazy-tabs.js",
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
            }
        });
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyTabs",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true,
                    instanceName: "rightTabs"
                },
                self: {
                    src: "dist/lazy-tabs.js",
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
            }
        });

        let endpoints = instanceResolver.resolveAllByPluginId("LazyTabs");
        expect(endpoints).toHaveLength(2);
        expect(endpoints.map((endpoint) => endpoint.getInstanceId()).sort()).toEqual([
            "leftTabs",
            "rightTabs"
        ]);
        expect(runtime.getByPluginId("LazyTabs")).toBe(null);
        expect(runtime.listByPluginId("LazyTabs")).toHaveLength(2);
        expect(runtime.getByInstanceId("leftTabs")).toMatchObject({
            pluginId: "LazyTabs",
            instanceId: "leftTabs",
            endpointState: "deferred"
        });
        expect(runtime.getByInstanceId("rightTabs")).toMatchObject({
            pluginId: "LazyTabs",
            instanceId: "rightTabs",
            endpointState: "deferred"
        });
        expect(runtime.getBufferedSummary("LazyTabs")).toBe(null);
        expect(runtime.getBufferedMessages("LazyTabs")).toEqual([]);
        expect(runtime.getTransitions("LazyTabs")).toEqual([]);

        router.dispatch({
            name: "SELECT_TAB",
            family: "command",
            room: "workspace.right.tabs",
            payload: {
                tabId: "settings"
            }
        });

        expect(runtime.getByInstanceId("leftTabs")).toMatchObject({
            bufferedCount: 0,
            activationState: "idle"
        });
        expect(runtime.getByInstanceId("rightTabs")).toMatchObject({
            bufferedCount: 1,
            activationState: "activating",
            activationTrigger: "SELECT_TAB"
        });
        expect(runtime.getBufferedSummary({
            pluginId: "LazyTabs",
            instanceId: "rightTabs"
        })).toEqual({
            bufferedCount: 1,
            bufferedNames: ["SELECT_TAB"]
        });
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    pluginId: "LazyTabs",
                    instanceId: "rightTabs",
                    self: {
                        src: "dist/lazy-tabs.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });
    });

});
