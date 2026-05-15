import {describe, expect, it} from "vitest";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";

function createPlugin(pluginId, instanceId = null) {
    return {
        getName() {
            return pluginId;
        },
        getInstanceId() {
            return instanceId;
        }
    };
}

describe("PluginInstanceResolver", () => {

    it("resolves plugin instances by plugin id, instance id and runtime target", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let alpha = createPlugin("alpha", "alpha#1");
        let beta = createPlugin("beta", "beta#9");

        registry.register(alpha);
        registry.register(beta);

        expect(resolver.resolve("alpha")).toBe(alpha);
        expect(resolver.resolve({
            pluginId: "beta"
        })).toBe(beta);
        expect(resolver.resolve({
            instanceId: "beta#9"
        })).toBe(beta);
        expect(resolver.resolve({
            pluginId: "beta",
            instanceName: "beta#9"
        })).toBe(beta);
        expect(resolver.resolve({
            target: {
                pluginId: "alpha",
                instanceId: "alpha#1"
            }
        })).toBe(alpha);
    });

    it("returns all instances for a canonical plugin id", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let alphaA = createPlugin("alpha", "alpha#1");
        let alphaB = createPlugin("alpha", "alpha#2");
        let beta = createPlugin("beta", "beta#1");

        registry.register(alphaA);
        registry.register(alphaB);
        registry.register(beta);

        expect(resolver.resolveAllByPluginId("alpha")).toEqual([alphaA, alphaB]);
        expect(resolver.resolve("alpha")).toBe(null);
        expect(resolver.resolve({
            pluginId: "alpha"
        })).toBe(null);
        expect(resolver.resolve({
            pluginId: "alpha",
            instanceId: "alpha#2"
        })).toBe(alphaB);
        expect(resolver.resolveAllByPluginId("missing")).toEqual([]);
    });

    it("falls back from an unregistered plugin object to the stored instance with the same canonical plugin id", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let stored = createPlugin("LazyPlug", "LazyPlug#1");
        let replacementCandidate = createPlugin("LazyPlug", "LazyPlug#2");

        registry.register(stored);

        expect(resolver.resolve(replacementCandidate)).toBe(stored);
    });

});
