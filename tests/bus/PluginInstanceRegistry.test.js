import {describe, expect, it} from "vitest";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";

function createPlugin(name, instanceId = null) {
    return {
        getName() {
            return name;
        },
        getInstanceId() {
            return instanceId;
        }
    };
}

describe("PluginInstanceRegistry", () => {

    it("stores, resolves and removes plugin instances by runtime instance id or canonical plugin id", () => {
        let registry = new PluginInstanceRegistry();
        let alpha = createPlugin("alpha");
        let beta = createPlugin("beta", "beta:custom");

        expect(registry.register(alpha)).toBe(alpha);
        expect(registry.register(beta)).toBe(beta);
        expect(registry.getInstances()).toEqual([alpha, beta]);
        expect(alpha.getInstanceId()).toBe("alpha#1");
        expect(beta.getInstanceId()).toBe("beta:custom");
        expect(registry.getStoredInstance(createPlugin("alpha", "alpha#1"))).toBe(alpha);
        expect(registry.getInstanceByPluginId("alpha")).toBe(alpha);
        expect(registry.getInstanceById("beta:custom")).toBe(beta);
        expect(registry.hasInstance(beta)).toBe(true);
        expect(registry.remove("alpha")).toBe(alpha);
        expect(registry.getInstanceByPluginId("alpha")).toBe(null);
    });

    it("preserves logical runtime identity across plugin replacement", () => {
        let registry = new PluginInstanceRegistry();
        let alphaV1 = createPlugin("alpha");
        let alphaV2 = createPlugin("alpha", "alpha:custom");
        let nameless = {
            getName() {
                return "";
            }
        };

        registry.register(alphaV1);

        expect(alphaV1.getInstanceId()).toBe("alpha#1");
        expect(registry.replace(alphaV2)).toBe(alphaV1);
        expect(registry.getInstanceByPluginId("alpha")).toBe(alphaV2);
        expect(alphaV2.getInstanceId()).toBe("alpha#1");
        expect(() => registry.replace(nameless)).toThrow("Plugin instance update failed because plugin id is not resolved!");
        expect(() => registry.replace(createPlugin("missing", "missing:1"))).toThrow("missing plugin instance update failed because such an instance is not registered!");
    });

    it("separates canonical plugin id from configured instance names", () => {
        let registry = new PluginInstanceRegistry();
        let inspector = {
            getPluginId() {
                return "TabbedPane";
            },
            getName() {
                return "inspectorTabs";
            },
            getInstanceName() {
                return "inspectorTabs";
            }
        };
        let workspace = {
            getPluginId() {
                return "TabbedPane";
            },
            getName() {
                return "workspaceTabs";
            },
            getInstanceName() {
                return "workspaceTabs";
            }
        };

        registry.register(inspector);
        registry.register(workspace);

        expect(inspector.getInstanceId()).toBe("inspectorTabs");
        expect(workspace.getInstanceId()).toBe("workspaceTabs");
        expect(registry.getInstanceById("inspectorTabs")).toBe(inspector);
        expect(registry.getInstanceByPluginId("TabbedPane")).toBe(null);
        expect(registry.getInstancesByPluginId("TabbedPane")).toEqual([inspector, workspace]);
        expect(registry.remove("TabbedPane")).toBe(null);
        expect(registry.getInstances()).toEqual([inspector, workspace]);
    });

});
