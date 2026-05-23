import {describe, expect, it} from "vitest";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";

describe("PluginDefinitionRegistry", () => {

    it("registers, resolves and removes plugin definitions by plugin id", () => {
        let registry = new PluginDefinitionRegistry();
        let alpha = {
            pluginId: "alpha",
            pluginType: "hidden",
            self: {
                src: "dist/alpha.js",
                type: "text/javascript"
            },
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            }
        };
        let beta = {
            pluginId: "beta",
            pluginType: "visible",
            runtime: {
                lazyLoad: true
            },
            self: {
                src: "dist/beta.js",
                type: "module"
            },
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            }
        };

        expect(registry.register(alpha)).toMatchObject({pluginId: "alpha"});
        expect(registry.register(beta)).toMatchObject({pluginId: "beta"});
        expect(registry.getDefinitions()).toHaveLength(2);
        expect(registry.getDefinition("alpha")).toMatchObject({pluginId: "alpha"});
        expect(registry.getDefinition({
            pluginId: "alpha",
            instanceId: null
        })).toMatchObject({pluginId: "alpha"});
        expect(registry.hasDefinition("beta")).toBe(true);
        expect(registry.remove("alpha")).toMatchObject({pluginId: "alpha"});
        expect(registry.getDefinition("alpha")).toBe(null);
    });

    it("upserts and clones normalized plugin definitions", () => {
        let registry = new PluginDefinitionRegistry();
        let definition = {
            pluginId: "alpha",
            pluginType: "hidden",
            self: {
                src: "dist/alpha.js",
                type: "text/javascript"
            },
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true,
                instanceId: "alpha.left"
            },
            transport: {
                accept: {
                    PING: {
                        deferredPolicy: "buffer",
                        deferredTtlMs: 250,
                        deferredBufferLimit: 3,
                        deferredOverflowPolicy: "drop-newest"
                    }
                },
                publish: {
                    PONG: {}
                },
                subscribe: {}
            }
        };

        let stored = registry.upsert(definition);
        definition.runtime.lazyLoad = false;
        definition.transport.accept.PING.deferredPolicy = "reject";

        expect(stored.runtime.lazyLoad).toBe(true);
        expect(stored.runtime.instanceId).toBe("alpha.left");
        expect(stored.transport.accept.PING.deferredPolicy).toBe("buffer");
        expect(stored.transport.accept.PING.deferredTtlMs).toBe(250);
        expect(stored.transport.accept.PING.deferredBufferLimit).toBe(3);
        expect(stored.transport.accept.PING.deferredOverflowPolicy).toBe("drop-newest");
        expect(registry.requireDefinition("alpha")).toMatchObject({
            pluginId: "alpha",
            runtime: {
                lazyLoad: true,
                instanceId: "alpha.left"
            }
        });
    });

    it("keeps repeated plugin definitions scoped by runtime instance id", () => {
        let registry = new PluginDefinitionRegistry();
        registry.upsert({
            pluginId: "TabbedPane",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "leftTabs"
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
        });
        registry.upsert({
            pluginId: "TabbedPane",
            pluginType: "visible",
            runtime: {
                lazyLoad: true,
                instanceId: "rightTabs"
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
        });

        expect(registry.getDefinitions()).toHaveLength(2);
        expect(registry.getDefinitionsByPluginId("TabbedPane")).toHaveLength(2);
        expect(registry.getDefinition("TabbedPane")).toBe(null);
        expect(() => registry.requireDefinition("TabbedPane")).toThrow('Plugin definition "TabbedPane" is ambiguous; use instanceId');
        expect(registry.getDefinition({
            pluginId: "TabbedPane",
            instanceId: "leftTabs"
        })).toMatchObject({
            pluginId: "TabbedPane",
            runtime: {
                instanceId: "leftTabs"
            },
            transport: {
                accept: {
                    SELECT_TAB: {
                        room: "workspace.left.tabs"
                    }
                }
            }
        });
        expect(registry.getDefinition({
            pluginId: "TabbedPane",
            instanceId: "rightTabs"
        })).toMatchObject({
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
        expect(registry.requireDefinition({
            pluginId: "TabbedPane",
            instanceId: "rightTabs"
        })).toMatchObject({
            runtime: {
                instanceId: "rightTabs"
            }
        });
    });

});
