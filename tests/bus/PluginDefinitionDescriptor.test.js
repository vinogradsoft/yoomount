import {describe, expect, it} from "vitest";
import {
    createPluginDefinitionDescriptor,
    resolvePluginDefinitionInstanceId
} from "../../src/bus/PluginDefinitionDescriptor.js";

function createTransport() {
    return {
        accept: {},
        publish: {},
        subscribe: {}
    };
}

describe("PluginDefinitionDescriptor", () => {

    it("normalizes register meta identity into target pluginId and instanceId", () => {
        let descriptor = createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            runtime: {
                instanceId: "rightPanel"
            },
            transport: createTransport(),
            registerMeta: {
                pluginId: "OldPanel",
                instanceId: "oldPanel",
                instanceName: "oldPanelName",
                target: {
                    pluginId: "WrongPanel",
                    instanceId: "wrongPanel",
                    instanceName: "wrongPanelName"
                },
                self: {
                    src: "dist/lazy-panel.js",
                    type: "module"
                }
            }
        });

        expect(descriptor.registerMeta).toEqual({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightPanel"
            },
            self: {
                src: "dist/lazy-panel.js",
                type: "module"
            }
        });
    });

    it("does not resolve register meta target instanceName as instance identity", () => {
        expect(resolvePluginDefinitionInstanceId({
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceName: "rightPanel"
                }
            }
        })).toBe(null);

        expect(resolvePluginDefinitionInstanceId({
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        })).toBe("rightPanel");
    });

    it("does not resolve definition target instanceName as instance identity", () => {
        expect(resolvePluginDefinitionInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceName: "rightPanel"
            }
        })).toBe(null);

        expect(resolvePluginDefinitionInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightPanel"
            }
        })).toBe("rightPanel");
    });

    it("does not resolve top-level definition instanceName as instance identity", () => {
        expect(resolvePluginDefinitionInstanceId({
            pluginId: "LazyPanel",
            instanceName: "rightPanel"
        })).toBe(null);

        expect(resolvePluginDefinitionInstanceId({
            pluginId: "LazyPanel",
            instanceId: "rightPanel"
        })).toBe("rightPanel");

        expect(() => resolvePluginDefinitionInstanceId({
            pluginId: "LazyPanel",
            runtime: {
                instanceName: "rightPanel"
            }
        })).toThrow("Plugin definition runtime instance identity must use instanceId");
    });

    it("rejects runtime instanceName in definition descriptors", () => {
        expect(() => createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            runtime: {
                instanceName: "rightPanel"
            },
            transport: createTransport()
        })).toThrow("Plugin definition runtime instance identity must use instanceId");
    });

});
