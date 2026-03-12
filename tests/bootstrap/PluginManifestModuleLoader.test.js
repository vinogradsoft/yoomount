import {describe, expect, it, vi} from "vitest";
import PluginManifestModuleLoader, {
    normalizePluginManifestRef
} from "../../src/bootstrap/PluginManifestModuleLoader.js";

describe("PluginManifestModuleLoader", () => {

    it("loads manifest modules through a manifest ref and caches the result", async () => {
        let loadModule = vi.fn(async () => ({
            default: {
                identity: {
                    id: "plug.viewer",
                    version: "0.1.0",
                    title: "Viewer"
                },
                runtime: {
                    visual: true,
                    lazyLoad: false,
                    deferredEndpointAllowed: false,
                    singleton: true
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                },
                capabilities: [],
                requires: {
                    capabilities: [],
                    optionalCapabilities: []
                },
                replay: {
                    recordPolicy: {},
                    replayPolicy: {}
                },
                config: {
                    schema: {},
                    defaults: {}
                }
            }
        }));
        let loader = new PluginManifestModuleLoader({
            loadModule: loadModule
        });

        let first = await loader.loadManifest("dist/plug.viewer.manifest.js");
        let second = await loader.loadManifest({
            src: "dist/plug.viewer.manifest.js",
            exportName: "default"
        });

        expect(normalizePluginManifestRef("dist/plug.viewer.manifest.js")).toEqual({
            src: "dist/plug.viewer.manifest.js",
            exportName: "default"
        });
        expect(loadModule).toHaveBeenCalledTimes(1);
        expect(first).toEqual(second);
        expect(first).not.toBe(second);
    });

});
