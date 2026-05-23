import {describe, expect, it} from "vitest";
import {
    createPluginDefinitionDescriptor,
    resolvePluginDefinitionInstanceId,
    resolvePluginDefinitionReferenceInstanceId
} from "../../src/bus/PluginDefinitionDescriptor.js";

function createTransport() {
    return {
        accept: {},
        publish: {},
        subscribe: {}
    };
}

describe("PluginDefinitionDescriptor", () => {

    it("normalizes register meta target from definition pluginId and runtime instanceId", () => {
        let descriptor = createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            runtime: {
                instanceId: "rightPanel"
            },
            transport: createTransport(),
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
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

    it("rejects register meta identity aliases", () => {
        expect(() => createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            runtime: {
                instanceId: "rightPanel"
            },
            transport: createTransport(),
            registerMeta: {
                pluginId: "LazyPanel",
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        })).toThrow("Plugin definition registerMeta identity must be declared in target");

        expect(() => resolvePluginDefinitionInstanceId({
            registerMeta: {
                instanceId: "rightPanel",
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        })).toThrow("Plugin definition registerMeta identity must be declared in target");

        expect(() => createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            runtime: {
                instanceId: "rightPanel"
            },
            transport: createTransport(),
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceName: "rightPanel"
                }
            }
        })).toThrow("Plugin definition registerMeta target instance identity must use instanceId");

        expect(() => resolvePluginDefinitionInstanceId({
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        })).toThrow("Plugin definition registerMeta target instance identity must be declared in runtime.instanceId");

        expect(resolvePluginDefinitionInstanceId({
            runtime: {
                instanceId: "rightPanel"
            },
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "rightPanel"
                }
            }
        })).toBe("rightPanel");

        expect(() => resolvePluginDefinitionInstanceId({
            runtime: {
                instanceId: "rightPanel"
            },
            registerMeta: {
                target: {
                    pluginId: "LazyPanel",
                    instanceId: "leftPanel"
                }
            }
        })).toThrow("Plugin definition registerMeta target instance identity must match runtime.instanceId");
    });

    it("rejects definition target instance identity aliases", () => {
        expect(() => resolvePluginDefinitionInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceName: "rightPanel"
            }
        })).toThrow("Plugin definition target instance identity must use instanceId");

        expect(() => resolvePluginDefinitionInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightPanel"
            }
        })).toThrow("Plugin definition target instance identity must be declared in runtime.instanceId");

        expect(resolvePluginDefinitionInstanceId({
            runtime: {
                instanceId: "rightPanel"
            },
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightPanel"
            }
        })).toBe("rightPanel");

        expect(() => resolvePluginDefinitionInstanceId({
            runtime: {
                instanceId: "rightPanel"
            },
            target: {
                pluginId: "LazyPanel",
                instanceId: "leftPanel"
            }
        })).toThrow("Plugin definition target instance identity must match runtime.instanceId");
    });

    it("rejects top-level definition instance identity aliases", () => {
        expect(() => resolvePluginDefinitionInstanceId({
            pluginId: "LazyPanel",
            instanceName: "rightPanel"
        })).toThrow("Plugin definition instance identity must use instanceId");

        expect(() => resolvePluginDefinitionInstanceId({
            pluginId: "LazyPanel",
            instanceId: "rightPanel"
        })).toThrow("Plugin definition instance identity must use runtime.instanceId");

        expect(() => resolvePluginDefinitionInstanceId({
            pluginId: "LazyPanel",
            runtime: {
                instanceName: "rightPanel"
            }
        })).toThrow("Plugin definition runtime instance identity must use instanceId");
    });

    it("resolves definition lookup references without treating them as definitions", () => {
        expect(resolvePluginDefinitionReferenceInstanceId({
            pluginId: "LazyPanel",
            instanceId: "rightPanel"
        })).toBe("rightPanel");

        expect(resolvePluginDefinitionReferenceInstanceId({
            pluginId: "LazyPanel",
            instanceId: null
        })).toBe(null);

        expect(resolvePluginDefinitionReferenceInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceId: "rightPanel"
            }
        })).toBe("rightPanel");

        expect(resolvePluginDefinitionReferenceInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceId: null
            }
        })).toBe(null);

        expect(() => resolvePluginDefinitionReferenceInstanceId({
            target: {
                pluginId: "LazyPanel",
                instanceName: "rightPanel"
            }
        })).toThrow("Plugin definition reference instance identity must use instanceId");

        expect(resolvePluginDefinitionReferenceInstanceId({
            runtime: {
                instanceId: "rightPanel"
            }
        })).toBe("rightPanel");
    });

    it("rejects runtime and top-level identity aliases in definition descriptors", () => {
        expect(() => createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            runtime: {
                instanceName: "rightPanel"
            },
            transport: createTransport()
        })).toThrow("Plugin definition runtime instance identity must use instanceId");

        expect(() => createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            instanceName: "rightPanel",
            runtime: {
                instanceId: "rightPanel"
            },
            transport: createTransport()
        })).toThrow("Plugin definition instance identity must use instanceId");

        expect(() => createPluginDefinitionDescriptor({
            pluginId: "LazyPanel",
            instanceId: "rightPanel",
            runtime: {
                instanceId: "rightPanel"
            },
            transport: createTransport()
        })).toThrow("Plugin definition instance identity must use runtime.instanceId");
    });

});
