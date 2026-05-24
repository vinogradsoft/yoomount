import {describe, expect, it, vi} from "vitest";
import PluginReferenceResolver from "../../src/bus/PluginReferenceResolver.js";
import PluginAssemblyRegistry from "../../src/bus/PluginAssemblyRegistry.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";
import {ACTIVATE_DEFERRED_PLUGIN} from "../../src/bus/DeferredPluginMessageNames.js";

describe("PluginReferenceResolver", () => {

    it("prefers live instance presentation over definition fallback", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "PlugVis",
            pluginType: "visible"
        }]);
        let assemblyRegistry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            presentation: {
                placementArea: "palettes"
            },
            menus: [{
                path: "Window/Show",
                icon: "<svg>menu</svg>"
            }]
        }]);
        let instanceRegistry = new PluginInstanceRegistry();
        let plugin = {
            getName() {
                return "PlugVis";
            },
            getTitle() {
                return "Live Plug";
            },
            getIcon() {
                return "<svg>live</svg>";
            }
        };
        instanceRegistry.register(plugin);
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(instanceRegistry),
            null,
            assemblyRegistry
        );

        expect(resolver.getPresentation("PlugVis")).toEqual({
            pluginId: "PlugVis",
            instanceId: "PlugVis#1",
            title: "Live Plug",
            icon: "<svg>live</svg>",
            pluginType: "visible",
            deferred: false,
            ready: true,
            instanceAvailable: true
        });
    });

    it("uses assembly menu metadata as presentation fallback when live icon is missing", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "PlugVis",
            pluginType: "visible"
        }]);
        let assemblyRegistry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "PlugVis",
                instanceId: null
            },
            presentation: {
                placementArea: "palettes"
            },
            menus: [{
                path: "Window/Show",
                icon: "<svg>menu</svg>"
            }]
        }]);
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(new PluginInstanceRegistry()),
            null,
            assemblyRegistry
        );

        expect(resolver.getPresentation("PlugVis")).toEqual({
            pluginId: "PlugVis",
            instanceId: null,
            title: "PlugVis",
            icon: "<svg>menu</svg>",
            pluginType: "visible",
            deferred: false,
            ready: false,
            instanceAvailable: false
        });
    });

    it("uses instance-specific assembly metadata for repeated plugin ids", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "GenericPanel",
            pluginType: "visible",
            runtime: {
                instanceId: "leftPanel"
            }
        }, {
            pluginId: "GenericPanel",
            pluginType: "visible",
            runtime: {
                instanceId: "rightPanel"
            }
        }]);
        let assemblyRegistry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            menus: [{
                path: "Window/Left",
                icon: "<svg>left</svg>"
            }]
        }, {
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            },
            menus: [{
                path: "Window/Right",
                icon: "<svg>right</svg>"
            }]
        }]);
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(new PluginInstanceRegistry()),
            null,
            assemblyRegistry
        );

        expect(resolver.getPresentation({
            pluginId: "GenericPanel",
            instanceId: "rightPanel"
        })).toMatchObject({
            pluginId: "GenericPanel",
            instanceId: "rightPanel",
            icon: "<svg>right</svg>"
        });
        expect(resolver.getPresentation("GenericPanel")).toBe(null);
    });

    it("requests deferred activation when resolving a lazy plugin without a live instance", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {
                    COMMAND: {}
                },
                publish: [],
                subscribe: []
            }
        }]);
        let instanceRegistry = new PluginInstanceRegistry();
        let sender = {
            sendMessage: vi.fn()
        };
        let resolver = new PluginReferenceResolver(definitionRegistry, new PluginInstanceResolver(instanceRegistry));
        resolver.setSender(sender);

        expect(resolver.resolve("LazyViewer", {activateDeferred: true})).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: ACTIVATE_DEFERRED_PLUGIN,
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: null
                    }
                },
                priority: 1
            }
        });
    });

    it("does not treat deferred endpoint instances as live plugin instances", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "rightViewer"
            },
            transport: {
                accept: {
                    OPEN: {}
                },
                publish: [],
                subscribe: []
            }
        }]);
        let instanceRegistry = new PluginInstanceRegistry();
        let sender = {
            sendMessage: vi.fn()
        };
        let deferredEndpoint = {
            getName() {
                return "LazyViewer";
            },
            getInstanceId() {
                return "rightViewer";
            },
            isDeferredEndpoint() {
                return true;
            },
            isReady() {
                return false;
            }
        };
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(instanceRegistry)
        );
        instanceRegistry.register(deferredEndpoint);
        resolver.setSender(sender);

        expect(resolver.getPresentation({
            pluginId: "LazyViewer",
            instanceId: "rightViewer"
        })).toMatchObject({
            pluginId: "LazyViewer",
            instanceId: "rightViewer",
            deferred: true,
            ready: false,
            instanceAvailable: false
        });
        expect(resolver.resolve({
            pluginId: "LazyViewer",
            instanceId: "rightViewer"
        }, {
            activateDeferred: true
        })).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: ACTIVATE_DEFERRED_PLUGIN,
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: "rightViewer"
                    }
                },
                priority: 1
            }
        });
    });

    it("can request deferred activation from assembly metadata before the definition is declared", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let assemblyRegistry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "LazyViewer",
                instanceId: "rightViewer"
            },
            activation: {
                eager: false
            },
            menus: [{
                path: "Window/Right Viewer",
                icon: "<svg>right</svg>"
            }]
        }]);
        let resolver = new PluginReferenceResolver(
            new PluginDefinitionRegistry(),
            new PluginInstanceResolver(new PluginInstanceRegistry()),
            null,
            assemblyRegistry
        );
        resolver.setSender(sender);

        expect(resolver.getPresentation({
            pluginId: "LazyViewer",
            instanceId: "rightViewer"
        })).toMatchObject({
            pluginId: "LazyViewer",
            instanceId: "rightViewer",
            icon: "<svg>right</svg>",
            deferred: true,
            ready: false,
            instanceAvailable: false
        });

        expect(resolver.resolve({
            pluginId: "LazyViewer",
            instanceId: "rightViewer"
        }, {
            activateDeferred: true
        })).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: ACTIVATE_DEFERRED_PLUGIN,
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: "rightViewer"
                    }
                },
                priority: 1
            }
        });
    });

    it("uses a unique target-only assembly entry to complete plugin-only activation references", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let assemblyRegistry = new PluginAssemblyRegistry([{
            target: {
                pluginId: "LazyViewer",
                instanceId: "rightViewer"
            },
            activation: {
                eager: false
            },
            menus: [{
                path: "Window/Right Viewer",
                icon: "<svg>right</svg>"
            }]
        }]);
        let resolver = new PluginReferenceResolver(
            new PluginDefinitionRegistry(),
            new PluginInstanceResolver(new PluginInstanceRegistry()),
            null,
            assemblyRegistry
        );
        resolver.setSender(sender);

        expect(resolver.getPresentation("LazyViewer")).toMatchObject({
            pluginId: "LazyViewer",
            instanceId: "rightViewer",
            deferred: true,
            ready: false,
            instanceAvailable: false
        });

        expect(resolver.resolve("LazyViewer", {
            activateDeferred: true
        })).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: ACTIVATE_DEFERRED_PLUGIN,
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: "rightViewer"
                    }
                },
                priority: 1
            }
        });
    });

    it("requires instance identity when requesting activation for repeated lazy plugin ids", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "leftViewer"
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {
                    COMMAND: {}
                },
                publish: [],
                subscribe: []
            }
        }, {
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "rightViewer"
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {
                    COMMAND: {}
                },
                publish: [],
                subscribe: []
            }
        }]);
        let sender = {
            sendMessage: vi.fn()
        };
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(new PluginInstanceRegistry())
        );
        resolver.setSender(sender);

        expect(resolver.resolve("LazyViewer", {activateDeferred: true})).toBe(null);
        expect(sender.sendMessage).not.toHaveBeenCalled();

        expect(resolver.resolve({
            pluginId: "LazyViewer",
            instanceId: "rightViewer"
        }, {
            activateDeferred: true
        })).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: ACTIVATE_DEFERRED_PLUGIN,
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: "rightViewer"
                    }
                },
                priority: 1
            }
        });
    });

    it("does not bypass repeated lazy ambiguity when requesting activation directly", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "leftViewer"
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {},
                publish: [],
                subscribe: []
            }
        }, {
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "rightViewer"
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {},
                publish: [],
                subscribe: []
            }
        }]);
        let sender = {
            sendMessage: vi.fn()
        };
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(new PluginInstanceRegistry())
        );
        resolver.setSender(sender);

        expect(resolver.requestActivation("LazyViewer")).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

    it("does not request activation for an already live instance", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "rightViewer"
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {},
                publish: [],
                subscribe: []
            }
        }]);
        let instanceRegistry = new PluginInstanceRegistry();
        let liveInstance = {
            getName() {
                return "LazyViewer";
            },
            getInstanceId() {
                return "rightViewer";
            }
        };
        let sender = {
            sendMessage: vi.fn()
        };
        instanceRegistry.register(liveInstance);
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(instanceRegistry)
        );
        resolver.setSender(sender);

        expect(resolver.requestActivation({
            pluginId: "LazyViewer",
            instanceId: "rightViewer"
        })).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

    it("resolves and activates deferred plugin definitions by instance id only", () => {
        let definitionRegistry = new PluginDefinitionRegistry([{
            pluginId: "LazyViewer",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "rightViewer"
            },
            manifest: {
                identity: {
                    title: "Right Viewer"
                }
            },
            self: {
                src: "dist/plugVis.js",
                type: "text/javascript"
            },
            transport: {
                accept: {
                    COMMAND: {}
                },
                publish: [],
                subscribe: []
            }
        }]);
        let sender = {
            sendMessage: vi.fn()
        };
        let resolver = new PluginReferenceResolver(
            definitionRegistry,
            new PluginInstanceResolver(new PluginInstanceRegistry())
        );
        resolver.setSender(sender);

        expect(resolver.getPresentation({
            instanceId: "rightViewer"
        })).toEqual({
            pluginId: "LazyViewer",
            instanceId: "rightViewer",
            title: "Right Viewer",
            icon: null,
            pluginType: "visible",
            deferred: true,
            ready: false,
            instanceAvailable: false
        });

        expect(resolver.resolve({
            instanceId: "rightViewer"
        }, {
            activateDeferred: true
        })).toBe(null);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: ACTIVATE_DEFERRED_PLUGIN,
                family: "runtime",
                room: "platform.provisioning",
                meta: {
                    target: {
                        pluginId: "LazyViewer",
                        instanceId: "rightViewer"
                    }
                },
                priority: 1
            }
        });
    });

});
