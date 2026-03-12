import {describe, expect, it} from "vitest";
import {createExternalPluginInstance} from "../../src/bus/ExternalPluginEntryRuntime.js";

describe("ExternalPluginEntryRuntime", () => {

    it("creates a live plugin instance through createPlugin for manifest-backed entries", () => {
        let definition = {
            pluginId: "plug.viewer",
            manifest: {
                identity: {
                    id: "plug.viewer"
                }
            }
        };
        let instance = createExternalPluginInstance({
            createPlugin(context) {
                expect(context.pluginId).toBe("plug.viewer");
                expect(context.definition.pluginId).toBe("plug.viewer");
                expect(context.manifest.identity.id).toBe("plug.viewer");
                return {
                    getName() {
                        return "plug.viewer";
                    }
                };
            }
        }, {
            pluginId: "plug.viewer",
            definition: definition,
            event: {
                meta: {
                    pluginId: "plug.viewer"
                }
            }
        });

        expect(instance.getName()).toBe("plug.viewer");
        expect(instance.definitionDescriptor).toMatchObject({
            pluginId: "plug.viewer"
        });
    });

    it("rejects entries without createPlugin", () => {
        expect(() => createExternalPluginInstance({
            getName() {
                return "plug.viewer";
            }
        }, {
            pluginId: "plug.viewer",
            definition: {
                pluginId: "plug.viewer",
                manifest: {
                    identity: {
                        id: "plug.viewer"
                    }
                }
            }
        })).toThrow('Plugin "plug.viewer" must export createPlugin()');
    });

});
