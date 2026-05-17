import {describe, expect, it} from "vitest";
import {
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

});
