import {describe, expect, it} from "vitest";
import {normalizePluginAssemblyConfig} from "../../src/bootstrap/PluginAssemblyConfig.js";

describe("PluginAssemblyConfig", () => {

    it("normalizes array shorthand definitions into a definition catalog plus assembly references", () => {
        let normalized = normalizePluginAssemblyConfig([{
            pluginId: "Plug",
            pluginType: "hidden",
            runtime: {
                lazyLoad: true
            },
            self: {
                src: "dist/plug.js",
                type: "text/javascript"
            },
            transport: {
                accept: {
                    PING: {}
                },
                publish: ["PONG"],
                subscribe: []
            },
            menus: [{
                path: "Window/Plug"
            }]
        }]);

        expect(normalized.catalog.getDefinition("Plug")).toMatchObject({
            pluginId: "Plug",
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true
            },
            transport: {
                publish: {
                    PONG: {}
                }
            }
        });
        expect(normalized.assembly).toEqual([{
            pluginId: "Plug",
            activation: {
                eager: false
            },
            placementArea: null,
            menus: [{
                path: "Window/Plug"
            }],
            overrides: {}
        }]);
    });

    it("supports canonical catalog + assembly shape and manifest-based definitions", () => {
        let normalized = normalizePluginAssemblyConfig({
            catalog: [{
                manifest: {
                    identity: {
                        id: "plug.viewer",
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
                                room: "workspace.viewer",
                                recordable: true,
                                replayable: true,
                                requiresReady: true,
                                deferredPolicy: "buffer"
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
                    replay: {
                        recordPolicy: {},
                        replayPolicy: {}
                    },
                    config: {
                        schema: {},
                        defaults: {}
                    }
                },
                self: {
                    src: "dist/viewer.js",
                    type: "module"
                },
                type: "visible"
            }],
            assembly: [{
                pluginId: "plug.viewer",
                activation: {
                    eager: false
                },
                placementArea: "palettes",
                overrides: {
                    loader: {
                        mode: "dom-module"
                    }
                }
            }]
        });

        expect(normalized.catalog.getDefinition("plug.viewer")).toMatchObject({
            pluginId: "plug.viewer",
            manifest: {
                identity: {
                    id: "plug.viewer"
                }
            },
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true
            },
            transport: {
                accept: {
                    OPEN: {
                        deferredPolicy: "buffer"
                    }
                }
            }
        });
        expect(normalized.assembly).toEqual([{
            pluginId: "plug.viewer",
            activation: {
                eager: false
            },
            placementArea: "palettes",
            menus: [],
            overrides: {
                loader: {
                    mode: "dom-module"
                }
            }
        }]);
    });

});
