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
                deferredEndpointAllowed: true
            },
            transport: {
                accept: {
                    PING: {
                        deferredPolicy: "buffer"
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
        expect(stored.transport.accept.PING.deferredPolicy).toBe("buffer");
        expect(registry.requireDefinition("alpha")).toMatchObject({
            pluginId: "alpha",
            runtime: {
                lazyLoad: true
            }
        });
    });

});
