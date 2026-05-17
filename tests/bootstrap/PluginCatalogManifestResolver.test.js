import {describe, expect, it, vi} from "vitest";
import PluginCatalogManifestResolver from "../../src/bootstrap/PluginCatalogManifestResolver.js";
import PluginManifestModuleLoader from "../../src/bootstrap/PluginManifestModuleLoader.js";

function createManifest(id = "plug.viewer") {
    return {
        identity: {
            id: id,
            version: "0.1.0",
            title: "Viewer"
        },
        runtime: {
            visual: true,
            lazyLoad: true,
            deferredEndpointAllowed: true,
            singleton: true
        },
        transport: {
            accept: {
                OPEN: {
                    family: "command",
                    room: "workspace.viewer"
                }
            },
            publish: {},
            subscribe: {}
        },
        capabilities: [],
        requires: {
            capabilities: [],
            optionalCapabilities: []
        },
        config: {
            schema: {},
            defaults: {}
        }
    };
}

describe("PluginCatalogManifestResolver", () => {

    it("resolves manifest refs into inline manifest definitions before runtime normalization", async () => {
        let manifestLoader = new PluginManifestModuleLoader({
            loadModule: vi.fn(async () => ({
                default: createManifest("plug.viewer")
            }))
        });
        let resolver = new PluginCatalogManifestResolver({
            manifestLoader: manifestLoader
        });

        let resolved = await resolver.resolveJsonObject({
            plugins: {
                catalog: [{
                    manifestRef: "dist/plug.viewer.manifest.js",
                    self: {
                        src: "dist/plug.viewer.js",
                        type: "module"
                    }
                }],
                assembly: [{
                    target: {
                        pluginId: "plug.viewer",
                        instanceId: null
                    },
                    activation: {
                        eager: false
                    }
                }]
            }
        });

        expect(resolved.plugins.catalog[0]).toMatchObject({
            pluginId: "plug.viewer",
            manifest: {
                identity: {
                    id: "plug.viewer"
                }
            },
            self: {
                src: "dist/plug.viewer.js",
                type: "module"
            }
        });
        expect(resolved.plugins.catalog[0].manifestRef).toBeUndefined();
    });

    it("rejects manifest refs whose manifest identity disagrees with declared pluginId", async () => {
        let manifestLoader = new PluginManifestModuleLoader({
            loadModule: vi.fn(async () => ({
                default: createManifest("plug.other")
            }))
        });
        let resolver = new PluginCatalogManifestResolver({
            manifestLoader: manifestLoader
        });

        await expect(resolver.resolveJsonObject({
            plugins: {
                catalog: [{
                    pluginId: "plug.viewer",
                    manifestRef: "dist/plug.viewer.manifest.js"
                }]
            }
        })).rejects.toThrow('resolved id "plug.other" but catalog entry declares "plug.viewer"');
    });

});
