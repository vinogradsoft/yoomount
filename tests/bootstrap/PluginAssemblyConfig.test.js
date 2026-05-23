import {describe, expect, it} from "vitest";
import {
    createPluginAssemblyEntryTarget,
    createEffectivePluginAssemblyDefinition,
    diagnosePluginAssemblyConfig,
    normalizePluginAssemblyConfig,
    resolvePluginAssemblyEntryInstanceId,
    resolvePluginAssemblyEntryPluginId
} from "../../src/bootstrap/PluginAssemblyConfig.js";

function createTabbedPaneDefinition(instanceId, room, src = "dist/tabbed-pane.js") {
    return {
        pluginId: "TabbedPane",
        pluginType: "visible",
        runtime: {
            lazyLoad: true,
            instanceId: instanceId,
            room: room
        },
        self: {
            src: src,
            type: "module"
        },
        transport: {
            accept: {
                SELECT_TAB: {
                    family: "command"
                }
            },
            publish: {},
            subscribe: {}
        }
    };
}

describe("PluginAssemblyConfig", () => {

    it("rejects array shorthand plugin definitions", () => {
        let config = [{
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
        }];

        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Plugin config must be an object with catalog and assembly; array shorthand is not supported");
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 0,
                assemblyEntries: 0,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Plugin config must be an object with catalog and assembly; array shorthand is not supported"
                })
            ]
        });
    });

    it("rejects non-array catalog and assembly fields", () => {
        expect(() => normalizePluginAssemblyConfig({
            catalog: {}
        })).toThrow("plugins.catalog must be an array");
        expect(() => normalizePluginAssemblyConfig({
            assembly: {}
        })).toThrow("plugins.assembly must be an array");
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
                target: {
                    pluginId: "plug.viewer",
                    instanceId: null
                },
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
            target: {
                pluginId: "plug.viewer",
                instanceId: null
            },
            activation: {
                eager: false
            },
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
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                presentation: {
                    placementArea: "palettes"
                }
            }, {
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "rightPanel"
                },
                overrides: {
                    runtime: {
                        instanceId: "rightPanel"
                    }
                },
                presentation: {
                    placementArea: "instruments"
                }
            }]
        });

        expect(normalized.assembly).toEqual([
            expect.objectContaining({
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                presentation: {
                    placementArea: "palettes"
                }
            }),
            expect.objectContaining({
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "rightPanel"
                },
                presentation: {
                    placementArea: "instruments"
                }
            })
        ]);
    });

    it("resolves normalized assembly identity from the runtime target", () => {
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
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                }
            }]
        });
        let entry = normalized.assembly[0];

        expect(resolvePluginAssemblyEntryPluginId(entry)).toBe("GenericPanel");
        expect(resolvePluginAssemblyEntryInstanceId(entry)).toBe("leftPanel");
        expect(createPluginAssemblyEntryTarget(entry)).toEqual({
            pluginId: "GenericPanel",
            instanceId: "leftPanel"
        });
    });

    it("does not infer assembly entry target plugin id from definition fallback", () => {
        let definition = {
            pluginId: "GenericPanel",
            runtime: {
                instanceId: "rightPanel"
            }
        };

        expect(resolvePluginAssemblyEntryPluginId({})).toBe(null);
        expect(resolvePluginAssemblyEntryInstanceId({}, definition)).toBe(null);
        expect(createPluginAssemblyEntryTarget({}, definition)).toBe(null);
        expect(createPluginAssemblyEntryTarget({
            target: {
                pluginId: "GenericPanel"
            }
        }, definition)).toEqual({
            pluginId: "GenericPanel",
            instanceId: "rightPanel"
        });
    });

    it("accepts target-only assembly entries", () => {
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
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                presentation: {
                    placementArea: "palettes"
                }
            }]
        });

        expect(normalized.assembly).toEqual([expect.objectContaining({
            target: {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            presentation: {
                placementArea: "palettes"
            }
        })]);
    });

    it("rejects assembly entries without target plugin id", () => {
        let config = {
            catalog: [],
            assembly: [{
                activation: {
                    eager: true
                }
            }]
        };

        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Assembly entry target.pluginId is required");
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 0,
                assemblyEntries: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Assembly entry target.pluginId is required"
                })
            ]
        });
    });

    it("rejects top-level assembly identity", () => {
        let config = {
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
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                pluginId: "GenericPanel",
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                }
            }]
        };

        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Assembly entry identity must be declared in target");
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Assembly entry identity must be declared in target"
                })
            ]
        });
    });

    it("rejects assembly target instanceName aliases", () => {
        let config = {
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
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "GenericPanel",
                    instanceName: "leftPanel"
                }
            }]
        };

        expect(() => resolvePluginAssemblyEntryInstanceId(config.assembly[0]))
            .toThrow("Plugin assembly target instance identity must use instanceId");
        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Plugin assembly target instance identity must use instanceId");
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Plugin assembly target instance identity must use instanceId"
                })
            ]
        });
    });

    it("rejects catalog definition runtime instanceName aliases", () => {
        let config = {
            catalog: [{
                pluginId: "GenericPanel",
                pluginType: "visible",
                runtime: {
                    lazyLoad: true,
                    instanceName: "rightPanel"
                },
                self: {
                    src: "dist/generic-panel.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }]
        };

        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Plugin definition runtime instance identity must use instanceId");
        expect(diagnosePluginAssemblyConfig(config)).toMatchObject({
            healthy: false,
            issues: [
                expect.objectContaining({
                    code: "catalog-definition-normalization-failed",
                    message: "Plugin definition runtime instance identity must use instanceId"
                }),
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Plugin definition runtime instance identity must use instanceId"
                })
            ]
        });
    });

    it("rejects assembly entries with instanceName identity aliases in runtime overrides", () => {
        expect(() => normalizePluginAssemblyConfig({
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
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                runtime: {
                    instanceName: "leftPanel"
                }
            }]
        })).toThrow("Assembly entry runtime instance identity must use instanceId");

        let config = {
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
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                overrides: {
                    runtime: {
                        instanceName: "rightPanel"
                    }
                }
            }]
        };

        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Assembly entry overrides.runtime instance identity must use instanceId");
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Assembly entry overrides.runtime instance identity must use instanceId"
                })
            ]
        });
    });

    it("normalizes repeated catalog definitions into instance-targeted default assembly entries", () => {
        let config = {
            catalog: [
                createTabbedPaneDefinition("leftTabs", "workspace.left.tabs", "dist/left-tabs.js"),
                createTabbedPaneDefinition("rightTabs", "workspace.right.tabs", "dist/right-tabs.js")
            ]
        };
        let normalized = normalizePluginAssemblyConfig(config);

        expect(normalized.catalog.getDefinition("TabbedPane")).toBe(null);
        expect(normalized.catalog.getDefinitionsByPluginId("TabbedPane")).toHaveLength(2);
        expect(normalized.assembly).toEqual([
            expect.objectContaining({
                target: {
                    pluginId: "TabbedPane",
                    instanceId: "leftTabs"
                },
                activation: {
                    eager: false
                }
            }),
            expect.objectContaining({
                target: {
                    pluginId: "TabbedPane",
                    instanceId: "rightTabs"
                },
                activation: {
                    eager: false
                }
            })
        ]);
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: true,
            summary: {
                catalogDefinitions: 2,
                assemblyEntries: 2,
                issues: 0,
                errors: 0,
                warnings: 0
            },
            issues: []
        });
    });

    it("diagnoses target pluginId-only assembly references against repeated catalog definitions as ambiguous", () => {
        let diagnostics = diagnosePluginAssemblyConfig({
            catalog: [
                createTabbedPaneDefinition("leftTabs", "workspace.left.tabs"),
                createTabbedPaneDefinition("rightTabs", "workspace.right.tabs")
            ],
            assembly: [{
                target: {
                    pluginId: "TabbedPane",
                    instanceId: null
                }
            }]
        });

        expect(diagnostics.healthy).toBe(false);
        expect(diagnostics.summary).toEqual({
            catalogDefinitions: 2,
            assemblyEntries: 1,
            issues: 1,
            errors: 1,
            warnings: 0
        });
        expect(diagnostics.issues).toEqual([
            expect.objectContaining({
                code: "ambiguous-catalog-definition",
                pluginId: "TabbedPane",
                entryIndex: 0
            })
        ]);
    });

    it("diagnoses assembly config targets before bootstrap publishing", () => {
        let healthy = diagnosePluginAssemblyConfig({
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
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                }
            }, {
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "rightPanel"
                },
                overrides: {
                    self: {
                        src: "dist/generic-panel-right.js",
                        type: "module"
                    }
                }
            }]
        });

        expect(healthy).toEqual({
            healthy: true,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 2,
                issues: 0,
                errors: 0,
                warnings: 0
            },
            issues: []
        });

        let diagnostics = diagnosePluginAssemblyConfig({
            catalog: [{
                pluginId: "DeclaredViewer",
                manifest: {
                    identity: {
                        id: "ManifestViewer"
                    },
                    runtime: {
                        lazyLoad: true
                    },
                    transport: {
                        accept: {
                            OPEN: {}
                        },
                        publish: {},
                        subscribe: {}
                    }
                }
            }, {
                pluginId: "LazyMissingSelf",
                runtime: {
                    lazyLoad: true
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
                target: {
                    pluginId: "DeclaredViewer",
                    instanceId: null
                }
            }, {
                target: {
                    pluginId: "MissingDefinition",
                    instanceId: null
                }
            }, {
                target: {
                    pluginId: "LazyMissingSelf",
                    instanceId: null
                }
            }, {
                target: {
                    pluginId: "LazyMissingSelf",
                    instanceId: null
                }
            }]
        });

        expect(diagnostics.healthy).toBe(false);
        expect(diagnostics.summary).toEqual({
            catalogDefinitions: 2,
            assemblyEntries: 4,
            issues: 6,
            errors: 6,
            warnings: 0
        });
        expect(diagnostics.issues.map((issue) => issue.code)).toEqual([
            "manifest-plugin-id-mismatch",
            "missing-catalog-definition",
            "missing-catalog-definition",
            "missing-lazy-self-src",
            "duplicate-assembly-target",
            "missing-lazy-self-src"
        ]);
        expect(diagnostics.issues).toEqual([
            expect.objectContaining({
                code: "manifest-plugin-id-mismatch",
                pluginId: "DeclaredViewer",
                manifestPluginId: "ManifestViewer",
                definitionIndex: 0
            }),
            expect.objectContaining({
                code: "missing-catalog-definition",
                pluginId: "DeclaredViewer",
                entryIndex: 0
            }),
            expect.objectContaining({
                code: "missing-catalog-definition",
                pluginId: "MissingDefinition",
                entryIndex: 1
            }),
            expect.objectContaining({
                code: "missing-lazy-self-src",
                pluginId: "LazyMissingSelf",
                entryIndex: 2
            }),
            expect.objectContaining({
                code: "duplicate-assembly-target",
                pluginId: "LazyMissingSelf",
                entryIndex: 3,
                firstEntryIndex: 2
            }),
            expect.objectContaining({
                code: "missing-lazy-self-src",
                pluginId: "LazyMissingSelf",
                entryIndex: 3
            })
        ]);
    });

    it("creates effective assembly definitions with runtime, loader and self overrides", () => {
        let definition = normalizePluginAssemblyConfig({
            catalog: [{
                manifest: {
                    identity: {
                        id: "GenericPanel"
                    },
                    runtime: {
                        visual: true,
                        lazyLoad: true,
                        room: "catalog.panel"
                    },
                    transport: {
                        accept: {
                            OPEN: {}
                        },
                        publish: {},
                        subscribe: {}
                    }
                },
                self: {
                    src: "dist/generic-panel.js",
                    type: "module"
                }
            }]
        }).catalog.getDefinition("GenericPanel");
        let effective = createEffectivePluginAssemblyDefinition(definition, {
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            },
            activation: {
                eager: true
            },
            overrides: {
                runtime: {
                    instanceId: "rightPanel",
                    room: "workspace.right.panel"
                },
                loader: {
                    mode: "dom-module"
                },
                self: {
                    src: "dist/right-panel.js",
                    type: "module"
                }
            }
        });

        expect(effective).toMatchObject({
            pluginId: "GenericPanel",
            runtime: {
                lazyLoad: false,
                deferredEndpointAllowed: false,
                instanceId: "rightPanel",
                room: "workspace.right.panel"
            },
            registerMeta: {
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "rightPanel"
                },
                loader: {
                    mode: "dom-module"
                },
                self: {
                    src: "dist/right-panel.js",
                    type: "module"
                }
            },
            transport: {
                accept: {
                    OPEN: {
                        room: "workspace.right.panel"
                    }
                }
            }
        });
    });

    it("rejects top-level assembly placement", () => {
        let config = {
            catalog: [{
                pluginId: "TopLevelPlacementPanel",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/top-level-placement-panel.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "TopLevelPlacementPanel",
                    instanceId: null
                },
                placementArea: "palettes"
            }]
        };

        expect(() => normalizePluginAssemblyConfig(config))
            .toThrow("Assembly entry placement must be declared as presentation.placementArea");
        expect(diagnosePluginAssemblyConfig(config)).toEqual({
            healthy: false,
            summary: {
                catalogDefinitions: 1,
                assemblyEntries: 1,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [
                expect.objectContaining({
                    code: "assembly-normalization-failed",
                    message: "Assembly entry placement must be declared as presentation.placementArea"
                })
            ]
        });
    });

    it("normalizes canonical assembly presentation placement", () => {
        let normalized = normalizePluginAssemblyConfig({
            catalog: [{
                pluginId: "Panel",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/panel.js",
                    type: "module"
                },
                transport: {
                    accept: {},
                    publish: {},
                    subscribe: {}
                }
            }],
            assembly: [{
                target: {
                    pluginId: "Panel",
                    instanceId: null
                },
                presentation: {
                    placementArea: "palettes"
                }
            }]
        });

        expect(normalized.assembly[0]).toMatchObject({
            target: {
                pluginId: "Panel",
                instanceId: null
            },
            presentation: {
                placementArea: "palettes"
            }
        });
    });

});
