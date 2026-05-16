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
            instanceId: null,
            target: {
                pluginId: "Plug",
                instanceId: null
            },
            activation: {
                eager: false
            },
            placementArea: null,
            presentation: {},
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
                presentation: {
                    placementArea: "palettes"
                },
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
            instanceId: null,
            target: {
                pluginId: "plug.viewer",
                instanceId: null
            },
            activation: {
                eager: false
            },
            placementArea: null,
            presentation: {
                placementArea: "palettes"
            },
            menus: [],
            overrides: {
                loader: {
                    mode: "dom-module"
                }
            }
        }]);
    });

    it("normalizes repeated assembly entries with instance targets", () => {
        let normalized = normalizePluginAssemblyConfig({
            catalog: [{
                pluginId: "GenericPanel",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/generic-panel.js",
                    type: "module"
                },
                transport: {
                    accept: {
                        OPEN: {}
                    },
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                pluginId: "GenericPanel",
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                presentation: {
                    placementArea: "palettes"
                }
            }, {
                pluginId: "GenericPanel",
                overrides: {
                    runtime: {
                        instanceName: "rightPanel"
                    }
                },
                presentation: {
                    placementArea: "instruments"
                }
            }]
        });

        expect(normalized.assembly).toEqual([
            expect.objectContaining({
                pluginId: "GenericPanel",
                instanceId: "leftPanel",
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                placementArea: null,
                presentation: {
                    placementArea: "palettes"
                }
            }),
            expect.objectContaining({
                pluginId: "GenericPanel",
                instanceId: "rightPanel",
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "rightPanel"
                },
                placementArea: null,
                presentation: {
                    placementArea: "instruments"
                }
            })
        ]);
    });

    it("keeps legacy assembly placement as presentation fallback", () => {
        let normalized = normalizePluginAssemblyConfig({
            catalog: [{
                pluginId: "LegacyPanel",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/legacy-panel.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                pluginId: "LegacyPanel",
                placementArea: "palettes"
            }]
        });

        expect(normalized.assembly).toEqual([
            expect.objectContaining({
                pluginId: "LegacyPanel",
                placementArea: "palettes",
                presentation: {
                    placementArea: "palettes"
                }
            })
        ]);
    });

});
