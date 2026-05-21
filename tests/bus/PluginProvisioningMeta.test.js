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
    });

    it("rejects top-level identity beside the canonical target", () => {
        let meta = {
            pluginId: "LazyPanel",
            instanceId: "rightLazyPanel",
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightLazyPanel"
            }
        };

        expect(() => assertProvisioningTargetIdentityConsistent({meta: meta}))
            .toThrow("Provisioning target identity fields must agree");
        expect(() => createProvisioningTarget(meta))
            .toThrow("Provisioning target identity fields must agree");
        expect(() => normalizeProvisioningMeta(meta))
            .toThrow("Provisioning target identity fields must agree");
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

    it("rejects top-level identity instead of inferring provisioning target from it", () => {
        let meta = {
            pluginId: "TopLevelPanel",
            instanceId: "topLevelPanel",
            self: {
                src: "dist/top-level-panel.js",
                type: "module"
            }
        };

        expect(() => resolveProvisioningPluginId(meta))
            .toThrow("Provisioning identity must be declared in target");
        expect(() => resolveProvisioningInstanceId(meta))
            .toThrow("Provisioning identity must be declared in target");
        expect(() => createProvisioningTarget(meta))
            .toThrow("Provisioning identity must be declared in target");
        expect(() => normalizeProvisioningMeta(meta))
            .toThrow("Provisioning identity must be declared in target");
    });

});
