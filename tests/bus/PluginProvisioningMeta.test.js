import {describe, expect, it} from "vitest";
import {
    createProvisioningTarget,
    createProvisioningTargetKey,
    normalizeProvisioningMeta,
    resolveProvisioningInstanceId,
    resolveProvisioningPluginId
} from "../../src/bus/PluginProvisioningMeta.js";

describe("PluginProvisioningMeta", () => {

    it("resolves provisioning identity from canonical runtime target", () => {
        let meta = {
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightLazyPanel"
            }
        };

        expect(resolveProvisioningPluginId(meta)).toBe("LazyPanel");
        expect(resolveProvisioningInstanceId(meta)).toBe("rightLazyPanel");
        expect(resolveProvisioningPluginId({meta: meta})).toBe("LazyPanel");
        expect(resolveProvisioningInstanceId({meta: meta})).toBe("rightLazyPanel");
        expect(createProvisioningTarget(meta)).toEqual({
            pluginId: "LazyPanel",
            instanceId: "rightLazyPanel"
        });
        expect(createProvisioningTargetKey(meta)).toBe("instance:rightLazyPanel");
    });

    it("ignores top-level identity when resolving provisioning targets", () => {
        let meta = {
            pluginId: "LazyPanel",
            instanceName: "leftLazyPanel",
            target: {
                pluginId: "OtherPanel",
                instanceId: "otherPanel"
            }
        };

        expect(resolveProvisioningPluginId(meta)).toBe("OtherPanel");
        expect(resolveProvisioningInstanceId(meta)).toBe("otherPanel");
        expect(resolveProvisioningPluginId({
            pluginId: "LegacyOnly"
        })).toBe(null);
        expect(resolveProvisioningInstanceId({
            instanceId: "legacyOnly"
        })).toBe(null);
    });

    it("preserves canonical target and loader provisioning fields", () => {
        expect(normalizeProvisioningMeta({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightLazyPanel"
            },
            self: {
                src: "dist/lazy-panel.js",
                type: "module"
            }
        })).toEqual({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightLazyPanel"
            },
            self: {
                src: "dist/lazy-panel.js",
                type: "module"
            }
        });
    });

    it("drops top-level identity instead of inferring provisioning target from it", () => {
        expect(normalizeProvisioningMeta({
            pluginId: "LegacyPanel",
            instanceId: "legacyPanel",
            self: {
                src: "dist/legacy-panel.js",
                type: "module"
            }
        })).toEqual({
            self: {
                src: "dist/legacy-panel.js",
                type: "module"
            }
        });
    });

});
