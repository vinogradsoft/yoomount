import {describe, expect, it} from "vitest";
import {
    assertProvisioningTargetIdentityConsistent,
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

    it("rejects top-level identity that conflicts with the canonical target", () => {
        let meta = {
            pluginId: "LazyPanel",
            instanceName: "leftLazyPanel",
            target: {
                pluginId: "OtherPanel",
                instanceId: "otherPanel"
            }
        };

        expect(() => resolveProvisioningPluginId(meta))
            .toThrow("Provisioning target identity fields must agree");
        expect(() => resolveProvisioningInstanceId(meta))
            .toThrow("Provisioning target identity fields must agree");
        expect(() => createProvisioningTarget(meta))
            .toThrow("Provisioning target identity fields must agree");
        expect(() => normalizeProvisioningMeta(meta))
            .toThrow("Provisioning target identity fields must agree");
        expect(resolveProvisioningPluginId({
            pluginId: "LegacyOnly"
        })).toBe(null);
        expect(resolveProvisioningInstanceId({
            instanceId: "legacyOnly"
        })).toBe(null);
    });

    it("allows matching legacy identity beside the canonical target", () => {
        let meta = {
            pluginId: "LazyPanel",
            instanceId: "rightLazyPanel",
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightLazyPanel"
            }
        };

        expect(assertProvisioningTargetIdentityConsistent({meta: meta})).toBe(true);
        expect(createProvisioningTarget(meta)).toEqual({
            pluginId: "LazyPanel",
            instanceId: "rightLazyPanel"
        });
        expect(normalizeProvisioningMeta(meta)).toEqual({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightLazyPanel"
            }
        });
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
