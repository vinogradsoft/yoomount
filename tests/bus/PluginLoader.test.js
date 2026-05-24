import {describe, expect, it, vi} from "vitest";
import BusPluginRegistry from "../../src/bus/BusPluginRegistry.js";
import BusRouter from "../../src/bus/BusRouter.js";
import DeferredPluginEndpoint from "../../src/bus/DeferredPluginEndpoint.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import PluginLoader from "../../src/bus/PluginLoader.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";

describe("PluginLoader", () => {

    it("replaces a deferred endpoint with the loaded live plugin during register handoff", () => {
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyPlug",
            manifest: {
                identity: {
                    id: "LazyPlug",
                    version: "0.1.0",
                    title: "LazyPlug"
                },
                runtime: {
                    visual: false,
                    lazyLoad: true,
                    deferredEndpointAllowed: true,
                    singleton: true
                },
                transport: {
                    accept: {
                        PING: {
                            family: "command",
                            room: "workspace.lazy"
                        }
                    },
                    publish: {},
                    subscribe: {}
                },
                capabilities: [],
                requires: {
                    capabilities: [],
                    optionalCapabilities: []
                },
                config: {
                    schema: {},
                    defaults: {}
                }
            },
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true
            },
            transport: {
                accept: {
                    PING: {
                        family: "command",
                        room: "workspace.lazy",
                        deferredPolicy: "buffer"
                    }
                },
                publish: {},
                subscribe: {}
            },
            registerMeta: {
                target: {
                    pluginId: "LazyPlug"
                },
                self: {
                    src: "dist/lazy.js",
                    type: "text/javascript"
                }
            }
        }]);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let endpoint = new DeferredPluginEndpoint("LazyPlug", {
            getDefinition() {
                return {
                    pluginId: "LazyPlug",
                    pluginType: "hidden",
                    runtime: {
                        lazyLoad: true,
                        deferredEndpointAllowed: true
                    },
                    transport: {
                        accept: {
                            PING: {
                                deferredPolicy: "buffer"
                            }
                        },
                        publish: [],
                        subscribe: []
                    }
                };
            },
            handleDeferredAccept() {
            }
        });
        let entryPoint = {
            createPlugin: vi.fn(() => ({
                getName() {
                    return "LazyPlug";
                },
                getTransportHandlers() {
                    return {
                        accept: {
                            PING() {
                            }
                        },
                        subscribe: {}
                    };
                },
                getTransportMessageDescriptors() {
                    return {
                        accept: {
                            PING: {
                                family: "command",
                                room: "workspace.lazy"
                            }
                        }
                    };
                }
            }))
        };
        let strategyRecord = {
            name: "classic-script",
            requestedName: "classic-script",
            fallback: false,
            strategy: {
                clear: vi.fn(),
                resolve: vi.fn(() => entryPoint)
            }
        };
        let loader = new PluginLoader(registry, {
            select() {
                return strategyRecord;
            }
        }, definitionRegistry);

        router.setSender(sender);
        router.setPluginDefinitionRegistry(definitionRegistry);
        registry.register(endpoint);
        let livePlugin = entryPoint.createPlugin.mock.results.length > 0
            ? entryPoint.createPlugin.mock.results[0].value
            : null;
        expect(endpoint.isDeferredEndpoint()).toBe(true);
        loader.setSender(sender);
        loader.processRegister(null, {
            meta: {
                target: {
                    pluginId: "LazyPlug",
                    instanceId: null
                },
                self: {
                    src: "dist/lazy.js",
                    type: "text/javascript"
                }
            }
        }, {
            getAttribute() {
                return "dist/lazy.js";
            },
            tagName: "SCRIPT"
        }, strategyRecord);

        livePlugin = instanceRegistry.getInstanceByPluginId("LazyPlug");
        expect(entryPoint.createPlugin).toHaveBeenCalledTimes(1);
        expect(instanceRegistry.getInstanceByPluginId("LazyPlug")).toBe(livePlugin);
        expect(livePlugin.definitionDescriptor).toMatchObject({
            pluginId: "LazyPlug"
        });
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_COMPLETE",
                family: "runtime",
                room: "platform.lifecycle",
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
    });

    it("replaces the matching deferred endpoint when repeated plugin ids have instance ids", () => {
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyTabs",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true,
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
            },
            registerMeta: {
                target: {
                    pluginId: "LazyTabs"
                },
                self: {
                    src: "dist/lazy-tabs.js",
                    type: "module"
                }
            }
        }, {
            pluginId: "LazyTabs",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true,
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
            },
            registerMeta: {
                target: {
                    pluginId: "LazyTabs"
                },
                self: {
                    src: "dist/lazy-tabs.js",
                    type: "module"
                }
            }
        }]);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let leftDefinition = definitionRegistry.getDefinition({
            pluginId: "LazyTabs",
            instanceId: "leftTabs"
        });
        let rightDefinition = definitionRegistry.getDefinition({
            pluginId: "LazyTabs",
            instanceId: "rightTabs"
        });
        let endpointRuntime = {
            getDefinition() {
                return null;
            },
            handleDeferredAccept() {
            }
        };
        let leftEndpoint = new DeferredPluginEndpoint("LazyTabs", endpointRuntime, {
            instanceId: "leftTabs",
            definition: leftDefinition
        });
        let rightEndpoint = new DeferredPluginEndpoint("LazyTabs", endpointRuntime, {
            instanceId: "rightTabs",
            definition: rightDefinition
        });
        let entryPoint = {
            createPlugin: vi.fn((context) => {
                expect(context.instanceId).toBe("rightTabs");
                expect(context.definition.runtime.instanceId).toBe("rightTabs");
                return {
                    getName() {
                        return "LazyTabs";
                    },
                    getTransportHandlers() {
                        return {
                            accept: {
                                SELECT_TAB() {
                                }
                            },
                            subscribe: {}
                        };
                    }
                };
            })
        };
        let strategyRecord = {
            name: "module",
            requestedName: "module",
            fallback: false,
            strategy: {
                clear: vi.fn(),
                resolve: vi.fn(() => entryPoint)
            }
        };
        let loader = new PluginLoader(registry, {
            select() {
                return strategyRecord;
            }
        }, definitionRegistry);

        router.setSender(sender);
        router.setPluginDefinitionRegistry(definitionRegistry);
        registry.register(leftEndpoint);
        registry.register(rightEndpoint);
        loader.setSender(sender);

        loader.processRegister(null, {
            meta: {
                target: {
                    pluginId: "LazyTabs",
                    instanceId: "rightTabs"
                },
                self: {
                    src: "dist/lazy-tabs.js",
                    type: "module"
                }
            }
        }, {
            getAttribute() {
                return "dist/lazy-tabs.js";
            },
            tagName: "SCRIPT"
        }, strategyRecord);

        let rightPlugin = instanceResolver.resolve({
            pluginId: "LazyTabs",
            instanceId: "rightTabs"
        });
        expect(instanceResolver.resolve({
            pluginId: "LazyTabs",
            instanceId: "leftTabs"
        })).toBe(leftEndpoint);
        expect(rightPlugin).not.toBe(rightEndpoint);
        expect(rightPlugin.getInstanceId()).toBe("rightTabs");
        expect(rightPlugin.definitionDescriptor.runtime.instanceId).toBe("rightTabs");
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_COMPLETE",
                family: "runtime",
                room: "platform.lifecycle",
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

    it("registers target-addressed provisioning messages against the matching deferred endpoint", () => {
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyPanel",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true,
                instanceId: "rightPanel"
            },
            self: {
                src: "dist/lazy-panel.js",
                type: "module"
            },
            transport: {
                accept: {
                    OPEN: {
                        family: "command",
                        room: "workspace.right.panel"
                    }
                },
                publish: {},
                subscribe: {}
            },
            registerMeta: {
                target: {
                    pluginId: "LazyPanel"
                },
                self: {
                    src: "dist/lazy-panel.js",
                    type: "module"
                }
            }
        }]);
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(instanceRegistry, instanceResolver, router);
        let definition = definitionRegistry.getDefinition({
            pluginId: "LazyPanel",
            instanceId: "rightPanel"
        });
        let endpoint = new DeferredPluginEndpoint("LazyPanel", {
            getDefinition() {
                return null;
            },
            handleDeferredAccept() {
            }
        }, {
            instanceId: "rightPanel",
            definition: definition
        });
        let entryPoint = {
            createPlugin: vi.fn((context) => {
                expect(context.pluginId).toBe("LazyPanel");
                expect(context.instanceId).toBe("rightPanel");
                expect(context.definition.runtime.instanceId).toBe("rightPanel");
                return {
                    getName() {
                        return "LazyPanel";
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
            })
        };
        let strategyRecord = {
            name: "module",
            requestedName: "module",
            fallback: false,
            strategy: {
                clear: vi.fn(),
                resolve: vi.fn(() => entryPoint)
            }
        };
        let loader = new PluginLoader(registry, {
            select() {
                return strategyRecord;
            }
        }, definitionRegistry);

        router.setSender(sender);
        router.setPluginDefinitionRegistry(definitionRegistry);
        registry.register(endpoint);
        loader.setSender(sender);

        loader.processRegister(null, {
            meta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                },
                self: {
                    src: "dist/lazy-panel.js",
                    type: "module"
                }
            }
        }, {
            getAttribute() {
                return "dist/lazy-panel.js";
            },
            tagName: "SCRIPT"
        }, strategyRecord);

        let livePlugin = instanceResolver.resolve({
            pluginId: "LazyPanel",
            instanceId: "rightPanel"
        });
        expect(livePlugin).not.toBe(endpoint);
        expect(livePlugin.getInstanceId()).toBe("rightPanel");
        expect(livePlugin.definitionDescriptor.runtime.instanceId).toBe("rightPanel");
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "REGISTER_COMPLETE",
                family: "runtime",
                room: "platform.lifecycle",
                meta: {
                    target: {
                        pluginId: "LazyPanel",
                        instanceId: "rightPanel"
                    },
                    self: {
                        src: "dist/lazy-panel.js",
                        type: "module"
                    }
                },
                priority: 1
            }
        });
    });

    it("emits target-addressed load error diagnostics", () => {
        let instanceRegistry = new PluginInstanceRegistry();
        let instanceResolver = new PluginInstanceResolver(instanceRegistry);
        let sender = {
            sendMessage: vi.fn()
        };
        let registry = new BusPluginRegistry(
            instanceRegistry,
            instanceResolver,
            new BusRouter()
        );
        let strategyRecord = {
            name: "module",
            requestedName: "module",
            fallback: false,
            strategy: {
                clear: vi.fn()
            }
        };
        let loader = new PluginLoader(registry, {
            select() {
                return strategyRecord;
            }
        }, new PluginDefinitionRegistry());

        loader.setSender(sender);
        loader.processLoadError({
            type: "error"
        }, {
            meta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                },
                self: {
                    src: "dist/lazy-panel.js",
                    type: "module"
                }
            }
        }, {
            getAttribute() {
                return "dist/lazy-panel.js";
            },
            tagName: "SCRIPT"
        }, "register", strategyRecord);

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "LOAD_ERROR",
                family: "runtime",
                room: "platform.lifecycle",
                meta: {
                    target: {
                        pluginId: "LazyPanel",
                        instanceId: "rightPanel"
                    },
                    self: {
                        src: "dist/lazy-panel.js",
                        type: "module"
                    },
                    loadError: {
                        code: "SCRIPT_LOAD_ERROR",
                        phase: "register",
                        target: {
                            pluginId: "LazyPanel",
                            instanceId: "rightPanel"
                        },
                        strategyName: "module",
                        requestedStrategyName: "module",
                        strategyFallback: false,
                        assetSrc: "dist/lazy-panel.js",
                        assetTag: "script",
                        eventType: "error"
                    }
                },
                priority: 1
            }
        });
    });

    it("emits target-addressed update lifecycle messages", () => {
        vi.useFakeTimers();
        try {
            let instanceRegistry = new PluginInstanceRegistry();
            let instanceResolver = new PluginInstanceResolver(instanceRegistry);
            let router = new BusRouter();
            let sender = {
                sendMessage: vi.fn()
            };
            let registry = new BusPluginRegistry(
                instanceRegistry,
                instanceResolver,
                router
            );
            let entryPoint = {
                createPlugin: vi.fn(() => ({
                    getName() {
                        return "LazyPanel";
                    }
                }))
            };
            let strategyRecord = {
                name: "module",
                requestedName: "module",
                fallback: false,
                strategy: {
                    clear: vi.fn(),
                    resolve: vi.fn(() => entryPoint)
                }
            };
            let loader = new PluginLoader(registry, {
                select() {
                    return strategyRecord;
                }
            }, new PluginDefinitionRegistry());

            router.setSender(sender);
            registry.register({
                getName() {
                    return "LazyPanel";
                }
            });
            loader.setSender(sender);

            loader.update({
                meta: {
                    target: {
                        pluginId: "LazyPanel",
                        instanceId: null
                    },
                    self: {
                        src: "dist/lazy-panel.js",
                        type: "module"
                    }
                }
            });

            expect(sender.sendMessage).toHaveBeenCalledWith({
                head: "job",
                body: {
                    name: "UPDATE_START",
                    family: "runtime",
                    room: "platform.lifecycle",
                    meta: {
                        target: {
                            pluginId: "LazyPanel",
                            instanceId: null
                        },
                        self: {
                            src: "dist/lazy-panel.js",
                            type: "module"
                        }
                    },
                    priority: 1
                }
            });

            loader.processUpdate(null, {
                meta: {
                    target: {
                        pluginId: "LazyPanel",
                        instanceId: null
                    },
                    self: {
                        src: "dist/lazy-panel.js",
                        type: "module"
                    }
                }
            }, {
                getAttribute() {
                    return "dist/lazy-panel.js";
                },
                tagName: "SCRIPT"
            }, strategyRecord);

            expect(sender.sendMessage).toHaveBeenCalledWith({
                head: "job",
                body: {
                    name: "UPDATE_COMPLETE",
                    family: "runtime",
                    room: "platform.lifecycle",
                    meta: {
                        target: {
                            pluginId: "LazyPanel",
                            instanceId: null
                        },
                        self: {
                            src: "dist/lazy-panel.js",
                            type: "module"
                        }
                    },
                    priority: 1
                }
            });
        } finally {
            vi.clearAllTimers();
            vi.useRealTimers();
        }
    });

});
