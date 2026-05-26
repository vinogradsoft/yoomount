import {describe, expect, it, vi} from "vitest";
import BusPluginRegistry from "../../src/bus/BusPluginRegistry.js";
import BusRouter from "../../src/bus/BusRouter.js";
import CapabilityResolver from "../../src/bus/CapabilityResolver.js";
import DeferredPluginRuntime from "../../src/bus/DeferredPluginRuntime.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";
import PluginRuntimeCoordinator from "../../src/bus/PluginRuntimeCoordinator.js";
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
                    target: {
                        pluginId: "LazyPlug",
                        instanceId: null
                    },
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
            bufferedNames: ["PING"],
            droppedCount: 0,
            expiredCount: 0,
            overflowDroppedCount: 0,
            overflowRejectedCount: 0,
            rejectedCount: 0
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
                target: {
                    pluginId: "LazyPlug",
                    instanceId: null
                }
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

    it("subscribes deferred endpoints from manifest transport and buffers observed messages until handoff", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtimeCoordinator = new PluginRuntimeCoordinator(instanceResolver, router);
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, runtimeCoordinator);
        let liveHandler = vi.fn();
        let publisher = {
            getName() {
                return "TopicPublisher";
            },
            getDefinitionDescriptor() {
                return {
                    pluginId: "TopicPublisher",
                    transport: {
                        accept: {},
                        publish: {
                            TOPIC_CHANGED: {
                                family: "event",
                                room: "workspace.editor"
                            }
                        },
                        subscribe: {}
                    }
                };
            }
        };

        router.setSender(sender);
        runtime.setSender(sender);
        router.registerPlugin(publisher);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyObserver",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy-observer.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {
                        TOPIC_CHANGED: {
                            family: "event",
                            room: "workspace.editor",
                            scope: "exact",
                            deferredBufferLimit: 1
                        }
                    }
                }
            }
        });

        let endpoint = instanceRegistry.getInstanceByPluginId("LazyObserver");
        expect(endpoint).toBeTruthy();
        expect(createPluginRuntimeDescriptor(endpoint)).toMatchObject({
            pluginId: "LazyObserver",
            runtimeState: "deferred",
            ready: false,
            transport: {
                accept: [],
                subscribe: ["TOPIC_CHANGED"],
                publish: []
            }
        });

        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor",
            meta: {
                seq: 1
            }
        });

        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyObserver",
                        instanceId: null
                    },
                    self: {
                        src: "dist/lazy-observer.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });
        expect(runtime.getBufferedSummary("LazyObserver")).toMatchObject({
            bufferedCount: 1,
            bufferedNames: ["TOPIC_CHANGED"]
        });
        expect(runtime.getMessageDiagnostics("LazyObserver")).toEqual({
            TOPIC_CHANGED: {
                policy: "buffer",
                source: "subscribe",
                family: "event",
                room: "workspace.editor",
                scope: "exact",
                bufferLimit: 1,
                overflowPolicy: "drop-oldest"
            }
        });

        let livePlugin = {
            getName() {
                return "LazyObserver";
            },
            getType() {
                return "hidden";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {},
                    publish: {},
                    subscribe: {
                        TOPIC_CHANGED: {
                            family: "event",
                            room: "workspace.editor",
                            scope: "exact"
                        }
                    }
                };
            },
            getTransportHandlers() {
                return {
                    accept: {},
                    subscribe: {
                        TOPIC_CHANGED: liveHandler
                    }
                };
            }
        };

        registry.update(livePlugin);
        runtime.handleRegisterComplete({
            meta: {
                target: {
                    pluginId: "LazyObserver",
                    instanceId: null
                }
            }
        });

        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: "TOPIC_CHANGED",
                family: "event",
                room: "workspace.editor",
                meta: {
                    seq: 1
                }
            }
        });

        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor",
            meta: {
                seq: 2
            }
        });

        expect(liveHandler).toHaveBeenCalledTimes(1);
        expect(liveHandler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor",
            meta: {
                seq: 2
            }
        });
        expect(sender.sendMessage).toHaveBeenCalledTimes(2);
    });

    it("keeps deferred room identity and buffered message context through handoff", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtimeCoordinator = new PluginRuntimeCoordinator(instanceResolver, router);
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, runtimeCoordinator);
        let publisher = {
            getPluginId() {
                return "VectorEditor";
            },
            getInstanceId() {
                return "vectorEditorA";
            },
            getDefinitionDescriptor() {
                return {
                    pluginId: "VectorEditor",
                    runtime: {
                        instanceId: "vectorEditorA",
                        room: "editor.vector"
                    },
                    transport: {
                        accept: {},
                        publish: {
                            SELECTION_CHANGED: {
                                family: "fact",
                                room: "editor.vector"
                            }
                        },
                        subscribe: {}
                    }
                };
            }
        };

        router.setSender(sender);
        runtime.setSender(sender);
        router.registerPlugin(publisher);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyVectorTool",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true,
                    instanceId: "vectorToolA",
                    room: "editor.vector.selection"
                },
                self: {
                    src: "dist/lazy-vector-tool.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        SET_WIDTH: {
                            family: "command",
                            room: "editor.vector.selection"
                        }
                    },
                    publish: {},
                    subscribe: {
                        SELECTION_CHANGED: {
                            family: "fact",
                            room: "editor.vector",
                            scope: "branch"
                        }
                    }
                }
            }
        });

        let endpoint = instanceRegistry.getInstanceById("vectorToolA");
        expect(createPluginRuntimeDescriptor(endpoint)).toMatchObject({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA",
            room: "editor.vector.selection",
            runtimeState: "deferred",
            ready: false,
            transportDescriptors: {
                accept: {
                    SET_WIDTH: {
                        family: "command",
                        room: "editor.vector.selection",
                        deferredPolicy: "buffer"
                    }
                },
                subscribe: {
                    SELECTION_CHANGED: {
                        family: "fact",
                        room: "editor.vector",
                        scope: "branch"
                    }
                }
            }
        });
        expect(runtime.getByInstanceId("vectorToolA")).toMatchObject({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA",
            room: "editor.vector.selection",
            deferredMessages: {
                SET_WIDTH: {
                    policy: "buffer",
                    family: "command",
                    room: "editor.vector.selection"
                },
                SELECTION_CHANGED: {
                    policy: "buffer",
                    source: "subscribe",
                    family: "fact",
                    room: "editor.vector",
                    scope: "branch"
                }
            }
        });
        expect(router.getRouteDiagnostics({
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection"
        })).toMatchObject({
            routeFound: true,
            routeType: "owner",
            selected: {
                roomKey: "editor.vector.selection",
                fallback: false
            },
            owner: {
                pluginId: "LazyVectorTool",
                instanceId: "vectorToolA"
            }
        });

        router.dispatch({
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection",
            meta: {
                target: {
                    pluginId: "LazyVectorTool",
                    instanceId: "vectorToolA"
                },
                correlationId: "corr-1",
                causationId: "cause-1",
                width: 120
            }
        });
        router.dispatch({
            name: "SELECTION_CHANGED",
            family: "fact",
            room: "editor.vector.selection.detail",
            meta: {
                source: {
                    pluginId: "VectorEditor",
                    instanceId: "vectorEditorA"
                },
                correlationId: "corr-1",
                causationId: "set-width-1",
                objectId: "rect-1"
            }
        });

        expect(runtime.getBufferedMessages({
            pluginId: "LazyVectorTool",
            instanceId: "vectorToolA"
        })).toMatchObject([{
            name: "SET_WIDTH",
            family: "command",
            room: "editor.vector.selection",
            meta: {
                target: {
                    pluginId: "LazyVectorTool",
                    instanceId: "vectorToolA"
                },
                correlationId: "corr-1",
                causationId: "cause-1",
                width: 120
            }
        }, {
            name: "SELECTION_CHANGED",
            family: "fact",
            room: "editor.vector.selection.detail",
            meta: {
                source: {
                    pluginId: "VectorEditor",
                    instanceId: "vectorEditorA"
                },
                correlationId: "corr-1",
                causationId: "set-width-1",
                objectId: "rect-1"
            }
        }]);
        expect(sender.sendMessage).toHaveBeenCalledTimes(1);
        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyVectorTool",
                        instanceId: "vectorToolA"
                    },
                    self: {
                        src: "dist/lazy-vector-tool.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });

        let livePlugin = {
            getPluginId() {
                return "LazyVectorTool";
            },
            getInstanceId() {
                return "vectorToolA";
            },
            getType() {
                return "hidden";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        SET_WIDTH: {
                            family: "command",
                            room: "editor.vector.selection"
                        }
                    },
                    publish: {},
                    subscribe: {
                        SELECTION_CHANGED: {
                            family: "fact",
                            room: "editor.vector",
                            scope: "branch"
                        }
                    }
                };
            },
            getTransportHandlers() {
                return {
                    accept: {
                        SET_WIDTH() {
                        }
                    },
                    subscribe: {
                        SELECTION_CHANGED() {
                        }
                    }
                };
            }
        };

        registry.update(livePlugin);
        runtime.handleRegisterComplete({
            meta: {
                target: {
                    pluginId: "LazyVectorTool",
                    instanceId: "vectorToolA"
                }
            }
        });

        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: "SET_WIDTH",
                family: "command",
                room: "editor.vector.selection",
                meta: {
                    target: {
                        pluginId: "LazyVectorTool",
                        instanceId: "vectorToolA"
                    },
                    correlationId: "corr-1",
                    causationId: "cause-1",
                    width: 120
                }
            }
        });
        expect(sender.sendMessage).toHaveBeenNthCalledWith(3, {
            head: "job",
            body: {
                name: "SELECTION_CHANGED",
                family: "fact",
                room: "editor.vector.selection.detail",
                meta: {
                    source: {
                        pluginId: "VectorEditor",
                        instanceId: "vectorEditorA"
                    },
                    correlationId: "corr-1",
                    causationId: "set-width-1",
                    objectId: "rect-1"
                }
            }
        });
        expect(runtime.getByInstanceId("vectorToolA")).toMatchObject({
            definitionState: "active",
            endpointState: "detached",
            activationState: "active",
            bufferedCount: 0,
            room: "editor.vector.selection"
        });
    });

    it("keeps repeated deferred subscription endpoints scoped by instance room", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtimeCoordinator = new PluginRuntimeCoordinator(instanceResolver, router);
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, runtimeCoordinator);
        let liveHandler = vi.fn();
        let publisher = {
            getName() {
                return "TopicPublisher";
            },
            getDefinitionDescriptor() {
                return {
                    pluginId: "TopicPublisher",
                    transport: {
                        accept: {},
                        publish: {
                            TOPIC_CHANGED: {
                                family: "event"
                            }
                        },
                        subscribe: {}
                    }
                };
            }
        };

        router.setSender(sender);
        runtime.setSender(sender);
        router.registerPlugin(publisher);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyObserver",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true,
                    instanceId: "leftObserver"
                },
                self: {
                    src: "dist/lazy-observer.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {
                        TOPIC_CHANGED: {
                            family: "event",
                            room: "workspace.left",
                            scope: "exact"
                        }
                    }
                }
            }
        });
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyObserver",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true,
                    instanceId: "rightObserver"
                },
                self: {
                    src: "dist/lazy-observer.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {
                        TOPIC_CHANGED: {
                            family: "event",
                            room: "workspace.right",
                            scope: "exact"
                        }
                    }
                }
            }
        });

        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.right",
            meta: {
                seq: 1
            }
        });

        expect(runtime.getByPluginId("LazyObserver")).toBe(null);
        expect(runtime.getByInstanceId("leftObserver")).toMatchObject({
            bufferedCount: 0,
            activationState: "idle"
        });
        expect(runtime.getByInstanceId("rightObserver")).toMatchObject({
            bufferedCount: 1,
            activationState: "activating",
            activationTrigger: "TOPIC_CHANGED"
        });
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyObserver",
                        instanceId: "rightObserver"
                    },
                    self: {
                        src: "dist/lazy-observer.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });

        let livePlugin = {
            getName() {
                return "LazyObserver";
            },
            getInstanceId() {
                return "rightObserver";
            },
            getType() {
                return "hidden";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {},
                    publish: {},
                    subscribe: {
                        TOPIC_CHANGED: {
                            family: "event",
                            room: "workspace.right",
                            scope: "exact"
                        }
                    }
                };
            },
            getTransportHandlers() {
                return {
                    accept: {},
                    subscribe: {
                        TOPIC_CHANGED: liveHandler
                    }
                };
            }
        };

        registry.update(livePlugin);
        runtime.handleRegisterComplete({
            meta: {
                target: {
                    pluginId: "LazyObserver",
                    instanceId: "rightObserver"
                }
            }
        });

        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.right",
            meta: {
                seq: 2
            }
        });
        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.left",
            meta: {
                seq: 3
            }
        });

        expect(liveHandler).toHaveBeenCalledTimes(1);
        expect(liveHandler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.right",
            meta: {
                seq: 2
            }
        });
        expect(runtime.getByInstanceId("leftObserver")).toMatchObject({
            bufferedCount: 1,
            activationState: "activating",
            activationTrigger: "TOPIC_CHANGED"
        });
    });

    it("activates and completes deferred instances from canonical target meta", () => {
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
                    lazyLoad: true,
                    instanceId: "rightViewer"
                },
                self: {
                    src: "dist/lazy-viewer.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        OPEN: {
                            family: "command",
                            room: "workspace.right.viewer"
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });

        expect(runtime.activateDefinition({
            meta: {
                target: {
                    pluginId: "LazyViewer",
                    instanceId: null
                }
            }
        })).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();
        expect(runtime.getByInstanceId("rightViewer")).toMatchObject({
            activationState: "idle"
        });

        expect(runtime.activateDefinition({
            meta: {
                target: {
                    pluginId: "LazyViewer",
                    instanceId: "rightViewer"
                }
            }
        })).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: "rightViewer"
                    },
                    self: {
                        src: "dist/lazy-viewer.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });

        let livePlugin = {
            getName() {
                return "LazyViewer";
            },
            getInstanceId() {
                return "rightViewer";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        OPEN: {
                            family: "command",
                            room: "workspace.right.viewer"
                        }
                    },
                    publish: {},
                    subscribe: {}
                };
            },
            getTransportHandlers() {
                return {
                    accept: {
                        OPEN() {
                        }
                    },
                    subscribe: {}
                };
            }
        };

        registry.update(livePlugin);
        runtime.handleRegisterComplete({
            meta: {
                target: {
                    pluginId: "LazyViewer",
                    instanceId: null
                }
            }
        });
        expect(runtime.getByInstanceId("rightViewer")).toMatchObject({
            activationState: "activating",
            endpointState: "handoff"
        });

        runtime.handleRegisterComplete({
            meta: {
                target: {
                    pluginId: "LazyViewer",
                    instanceId: "rightViewer"
                }
            }
        });

        expect(runtime.getByInstanceId("rightViewer")).toMatchObject({
            pluginId: "LazyViewer",
            instanceId: "rightViewer",
            definitionState: "active",
            endpointState: "detached",
            activationState: "active",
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
                target: {
                    pluginId: "LazyViewer",
                    instanceId: null
                }
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: null
                    },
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

    it("drops inactive messages without activating plugins when deferred policy is drop", () => {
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
                pluginId: "LazyDrop",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy-drop.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        NOTICE: {
                            deferredPolicy: "drop"
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });

        router.dispatch({
            name: "NOTICE",
            meta: {
                transient: true
            }
        });

        expect(sender.sendMessage).not.toHaveBeenCalled();
        expect(runtime.getBufferedSummary("LazyDrop")).toEqual({
            bufferedCount: 0,
            bufferedNames: [],
            droppedCount: 1,
            expiredCount: 0,
            overflowDroppedCount: 0,
            overflowRejectedCount: 0,
            rejectedCount: 0
        });
        expect(runtime.getByPluginId("LazyDrop")).toMatchObject({
            activationState: "idle",
            endpointState: "deferred"
        });
    });

    it("expires buffered messages before replay when their deferred ttl elapses", () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(1000);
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
                    pluginId: "LazyTtl",
                    runtime: {
                        lazyLoad: true
                    },
                    self: {
                        src: "dist/lazy-ttl.js",
                        type: "module"
                    },
                    transport: {
                        accept: {
                            PING: {
                                deferredPolicy: "buffer",
                                deferredTtlMs: 10
                            }
                        },
                        publish: {},
                        subscribe: {}
                    }
                }
            });

            router.dispatch({
                name: "PING",
                meta: {
                    probe: true
                }
            });

            expect(runtime.getBufferedSummary("LazyTtl")).toMatchObject({
                bufferedCount: 1,
                expiredCount: 0
            });

            vi.setSystemTime(1011);
            registry.update({
                getName() {
                    return "LazyTtl";
                },
                getTransportMessageDescriptors() {
                    return {
                        accept: {
                            PING: {}
                        },
                        publish: {},
                        subscribe: {}
                    };
                },
                getTransportHandlers() {
                    return {
                        accept: {
                            PING() {
                            }
                        },
                        subscribe: {}
                    };
                }
            });
            runtime.handleRegisterComplete({
                meta: {
                    target: {
                        pluginId: "LazyTtl",
                        instanceId: null
                    }
                }
            });

            expect(sender.sendMessage).toHaveBeenCalledTimes(1);
            expect(runtime.getBufferedSummary("LazyTtl")).toEqual({
                bufferedCount: 0,
                bufferedNames: [],
                droppedCount: 0,
                expiredCount: 1,
                overflowDroppedCount: 0,
                overflowRejectedCount: 0,
                rejectedCount: 0
            });
        } finally {
            vi.useRealTimers();
        }
    });

    it("limits buffered messages per deferred message and drops the oldest overflow by default", () => {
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
                pluginId: "LazyLimited",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy-limited.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {
                            deferredPolicy: "buffer",
                            deferredBufferLimit: 1,
                            deferredOverflowPolicy: "drop-oldest"
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });

        router.dispatch({
            name: "PING",
            meta: {
                seq: 1
            }
        });
        router.dispatch({
            name: "PING",
            meta: {
                seq: 2
            }
        });

        expect(runtime.getBufferedSummary("LazyLimited")).toEqual({
            bufferedCount: 1,
            bufferedNames: ["PING"],
            droppedCount: 0,
            expiredCount: 0,
            overflowDroppedCount: 1,
            overflowRejectedCount: 0,
            rejectedCount: 0
        });
        expect(runtime.getBufferedMessages("LazyLimited")).toMatchObject([{
            name: "PING",
            meta: {
                seq: 2
            }
        }]);
        expect(runtime.getByPluginId("LazyLimited")).toMatchObject({
            transportDescriptors: {
                accept: {
                    PING: {
                        deferredPolicy: "buffer",
                        deferredBufferLimit: 1,
                        deferredOverflowPolicy: "drop-oldest"
                    }
                }
            },
            deferredMessages: {
                PING: {
                    policy: "buffer",
                    bufferLimit: 1,
                    overflowPolicy: "drop-oldest"
                }
            }
        });
        expect(runtime.getMessageDiagnostics("LazyLimited")).toEqual({
            PING: {
                policy: "buffer",
                bufferLimit: 1,
                overflowPolicy: "drop-oldest"
            }
        });
        expect(sender.sendMessage).toHaveBeenCalledTimes(1);
    });

    it("can reject deferred buffer overflow while keeping the plugin activation request", () => {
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
                pluginId: "LazyRejectOverflow",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy-reject-overflow.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {
                            deferredPolicy: "buffer",
                            deferredBufferLimit: 1,
                            deferredOverflowPolicy: "reject"
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });

        router.dispatch({
            name: "PING",
            meta: {
                seq: 1
            }
        });
        expect(() => router.dispatch({
            name: "PING",
            meta: {
                seq: 2
            }
        })).toThrow('Deferred plugin "LazyRejectOverflow" rejected message "PING" because its buffer is full');

        expect(sender.sendMessage).toHaveBeenCalledTimes(1);
        expect(runtime.getBufferedSummary("LazyRejectOverflow")).toEqual({
            bufferedCount: 1,
            bufferedNames: ["PING"],
            droppedCount: 0,
            expiredCount: 0,
            overflowDroppedCount: 0,
            overflowRejectedCount: 1,
            rejectedCount: 0
        });
    });

    it("supports activation without replay backlog through zero deferred buffer limit", () => {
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
                pluginId: "LazyNoReplay",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy-no-replay.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {
                            deferredPolicy: "buffer",
                            deferredBufferLimit: 0
                        }
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });

        router.dispatch({
            name: "PING",
            meta: {
                probe: true
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyNoReplay",
                        instanceId: null
                    },
                    self: {
                        src: "dist/lazy-no-replay.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });
        expect(runtime.getBufferedSummary("LazyNoReplay")).toEqual({
            bufferedCount: 0,
            bufferedNames: [],
            droppedCount: 0,
            expiredCount: 0,
            overflowDroppedCount: 1,
            overflowRejectedCount: 0,
            rejectedCount: 0
        });
        expect(runtime.getByPluginId("LazyNoReplay")).toMatchObject({
            activationState: "activating",
            activationTrigger: "PING"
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
                    instanceId: "leftTabs"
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
                    instanceId: "rightTabs"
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
        expect(runtime.getDefinition("LazyTabs")).toBe(null);
        expect(runtime.getDefinition({
            pluginId: "LazyTabs",
            instanceId: "rightTabs"
        })).toMatchObject({
            pluginId: "LazyTabs",
            runtime: {
                instanceId: "rightTabs"
            },
            transport: {
                accept: {
                    SELECT_TAB: {
                        room: "workspace.right.tabs"
                    }
                }
            }
        });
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
            bufferedNames: ["SELECT_TAB"],
            droppedCount: 0,
            expiredCount: 0,
            overflowDroppedCount: 0,
            overflowRejectedCount: 0,
            rejectedCount: 0
        });
        expect(runtime.getBufferedSummary({
            pluginId: "LazyTabs",
            instanceName: "rightTabs"
        })).toBe(null);
        expect(runtime.getBufferedMessages({
            pluginId: "LazyTabs",
            instanceName: "rightTabs"
        })).toEqual([]);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_PLUGIN",
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyTabs",
                        instanceId: "rightTabs"
                    },
                    self: {
                        src: "dist/lazy-tabs.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });
    });

    it("exposes deferred capability requirements and provider diagnostics", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, null);
        let capabilityResolver = new CapabilityResolver(definitionRegistry, instanceResolver, runtime);
        let rightProvider = {
            getPluginId() {
                return "SelectionProvider";
            },
            getName() {
                return "SelectionProvider";
            },
            getInstanceId() {
                return "rightProvider";
            },
            getType() {
                return "hidden";
            }
        };

        definitionRegistry.upsert({
            pluginId: "SelectionProvider",
            pluginType: "hidden",
            runtime: {
                instanceId: "rightProvider",
                room: "workspace.right"
            },
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            },
            registerMeta: {
                target: {
                    pluginId: "SelectionProvider",
                    instanceId: "rightProvider"
                }
            },
            manifest: {
                capabilities: [{
                    name: "selection-provider",
                    scope: "room",
                    room: "workspace.right",
                    actions: ["read-selection"]
                }],
                requires: {
                    capabilities: [],
                    optionalCapabilities: []
                }
            }
        });
        instanceRegistry.register(rightProvider);
        runtime.setSender(sender);
        runtime.setCapabilityResolver(capabilityResolver);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyConsumer",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true,
                    deferredEndpointAllowed: true,
                    instanceId: "rightConsumer",
                    room: "workspace.right"
                },
                self: {
                    src: "dist/lazy-consumer.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    publish: {},
                    subscribe: {}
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

        expect(runtime.getByInstanceId("rightConsumer")).toMatchObject({
            pluginId: "LazyConsumer",
            instanceId: "rightConsumer",
            requirements: {
                required: [{
                    name: "selection-provider",
                    scope: "room",
                    room: "workspace.right"
                }],
                optional: [{
                    name: "theme-registry",
                    scope: "global"
                }]
            },
            requirementSummary: {
                required: {
                    total: 1,
                    ready: 1,
                    deferred: 0,
                    notReady: 0,
                    missing: 0,
                    ambiguous: 0,
                    unknown: 0
                },
                optional: {
                    total: 1,
                    ready: 0,
                    deferred: 0,
                    notReady: 0,
                    missing: 1,
                    ambiguous: 0,
                    unknown: 0
                }
            }
        });
        expect(runtime.getRequirementDiagnostics({
            pluginId: "LazyConsumer",
            instanceId: "rightConsumer"
        })).toEqual({
            required: [{
                requirement: {
                    name: "selection-provider",
                    scope: "room",
                    room: "workspace.right"
                },
                status: "ready",
                providers: [{
                    capability: {
                        name: "selection-provider",
                        scope: "room",
                        actions: ["read-selection"],
                        room: "workspace.right"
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

    it("lists unresolved deferred requirement issues without expanding every descriptor manually", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, new BusRouter());
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, null);
        let capabilityResolver = new CapabilityResolver(definitionRegistry, instanceResolver, runtime);

        runtime.setCapabilityResolver(capabilityResolver);
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyBrokenConsumer",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true,
                    deferredEndpointAllowed: true,
                    instanceId: "brokenConsumer",
                    room: "workspace.left"
                },
                self: {
                    src: "dist/lazy-broken-consumer.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    publish: {},
                    subscribe: {}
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

        expect(runtime.listRequirementIssues()).toMatchObject([{
            pluginId: "LazyBrokenConsumer",
            instanceId: "brokenConsumer",
            definitionState: "deferred",
            endpointState: "deferred",
            activationState: "idle",
            requirementSummary: {
                required: {
                    total: 1,
                    missing: 1
                },
                optional: {
                    total: 1,
                    missing: 1
                }
            },
            issueSummary: {
                required: {
                    total: 1,
                    missing: 1
                },
                optional: {
                    total: 0
                }
            },
            required: [{
                requirement: {
                    name: "selection-provider",
                    scope: "room",
                    room: "workspace.left"
                },
                status: "missing",
                providers: []
            }],
            optional: []
        }]);

        expect(runtime.listRequirementIssues({
            includeOptional: true
        })).toMatchObject([{
            issueSummary: {
                required: {
                    total: 1,
                    missing: 1
                },
                optional: {
                    total: 1,
                    missing: 1
                }
            },
            optional: [{
                requirement: {
                    name: "theme-registry",
                    scope: "global"
                },
                status: "missing",
                providers: []
            }]
        }]);
    });

    it("diagnoses deferred activation descriptors before the loader runs", () => {
        let definitionRegistry = new PluginDefinitionRegistry();
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, new BusRouter());
        let runtime = new DeferredPluginRuntime(registry, definitionRegistry, instanceResolver, null);

        runtime.declareDefinition({
            meta: {
                pluginId: "LazyMissingSelf",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true,
                    room: "activation.missing-self"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyMissingSrc",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true,
                    room: "activation.missing-src"
                },
                self: {
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });
        runtime.declareDefinition({
            meta: {
                pluginId: "LazyReady",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true,
                    room: "activation.ready"
                },
                self: {
                    src: "dist/lazy-ready.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    publish: {},
                    subscribe: {}
                }
            }
        });

        expect(runtime.getActivationDiagnostics("LazyMissingSelf")).toEqual({
            canActivate: false,
            endpointSupported: true,
            loaderMode: "classic-script",
            selfSrc: null,
            issues: [{
                code: "missing-self",
                message: "Deferred plugin activation requires registerMeta.self"
            }]
        });
        expect(runtime.getActivationDiagnostics("LazyMissingSrc")).toEqual({
            canActivate: false,
            endpointSupported: true,
            loaderMode: "dom-module",
            selfSrc: null,
            issues: [{
                code: "missing-self-src",
                message: "Deferred plugin activation requires registerMeta.self.src"
            }]
        });
        expect(runtime.getByPluginId("LazyReady")).toMatchObject({
            activationDiagnostics: {
                canActivate: true,
                endpointSupported: true,
                loaderMode: "dom-module",
                selfSrc: "dist/lazy-ready.js",
                issues: []
            }
        });
        expect(runtime.listActivationIssues()).toMatchObject([{
            pluginId: "LazyMissingSelf",
            activationDiagnostics: {
                canActivate: false,
                issues: [{
                    code: "missing-self"
                }]
            }
        }, {
            pluginId: "LazyMissingSrc",
            activationDiagnostics: {
                canActivate: false,
                issues: [{
                    code: "missing-self-src"
                }]
            }
        }]);

        runtime.handleLoadError({
            meta: {
                target: {
                    pluginId: "LazyReady",
                    instanceId: null
                },
                loadError: {
                    code: "SCRIPT_LOAD_ERROR"
                }
            }
        });

        expect(runtime.getActivationDiagnostics("LazyReady")).toMatchObject({
            canActivate: false,
            issues: [{
                code: "activation-failed",
                details: {
                    target: {
                        pluginId: "LazyReady",
                        instanceId: null
                    },
                    loadError: {
                        code: "SCRIPT_LOAD_ERROR"
                    }
                }
            }]
        });
        expect(runtime.getHealth()).toMatchObject({
            healthy: false,
            summary: {
                total: 3,
                bufferedCount: 0,
                states: {
                    definition: {
                        deferred: 2,
                        failed: 1
                    },
                    endpoint: {
                        deferred: 3
                    },
                    activation: {
                        idle: 2,
                        failed: 1
                    }
                }
            },
            issues: {
                activation: 3,
                requirements: 0
            },
            activationIssues: [{
                pluginId: "LazyMissingSelf"
            }, {
                pluginId: "LazyMissingSrc"
            }, {
                pluginId: "LazyReady"
            }],
            requirementIssues: []
        });
    });

});
