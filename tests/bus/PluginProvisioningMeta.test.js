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

    it("keeps explicit top-level provisioning identity as the shortest form", () => {
        let meta = {
            pluginId: "LazyPanel",
            instanceName: "leftLazyPanel",
            target: {
                pluginId: "OtherPanel",
                instanceId: "otherPanel"
            }
        };

        expect(resolveProvisioningPluginId(meta)).toBe("LazyPanel");
        expect(resolveProvisioningInstanceId(meta)).toBe("leftLazyPanel");
    });

    it("adds canonical target while preserving loader provisioning fields", () => {
        expect(normalizeProvisioningMeta({
            pluginId: "LazyPanel",
            instanceId: "rightLazyPanel",
            self: {
                src: "dist/lazy-panel.js",
                type: "module"
            }
        })).toEqual({
            pluginId: "LazyPanel",
            instanceId: "rightLazyPanel",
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

});
