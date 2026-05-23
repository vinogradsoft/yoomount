import {describe, expect, it, vi} from "vitest";
import DeferredPluginEndpoint from "../../src/bus/DeferredPluginEndpoint.js";

describe("DeferredPluginEndpoint", () => {

    it("resolves fallback definitions by runtime instance target", () => {
        let rightDefinition = {
            pluginId: "LazyTabs",
            runtime: {
                instanceId: "rightTabs"
            }
        };
        let runtime = {
            getDefinition: vi.fn((ref) => ref != null && ref.instanceId === "rightTabs" ? rightDefinition : null)
        };
        let endpoint = new DeferredPluginEndpoint("LazyTabs", runtime, {
            instanceId: "rightTabs"
        });

        expect(endpoint.getDefinitionDescriptor()).toBe(rightDefinition);
        expect(runtime.getDefinition).toHaveBeenCalledWith({
            pluginId: "LazyTabs",
            instanceId: "rightTabs"
        });
    });

});
