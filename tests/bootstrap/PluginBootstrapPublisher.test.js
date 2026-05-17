import {describe, expect, it, vi} from "vitest";
import PluginBootstrapPublisher from "../../src/bootstrap/PluginBootstrapPublisher.js";
import {DECLARE_PLUGIN_DEFINITION} from "../../src/bus/DeferredPluginMessageNames.js";
import {resolveDeclaredCapabilities} from "../../src/bus/PluginCapabilityDescriptor.js";

function createTabbedPaneDefinition(instanceName, room, src) {
    return {
        pluginId: "TabbedPane",
        pluginType: "visible",
        runtime: {
            lazyLoad: true,
            instanceName: instanceName,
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

describe("PluginBootstrapPublisher", () => {

    it("publishes lazy plugin definitions from catalog + assembly references", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = new PluginBootstrapPublisher(sender);

        publisher.publishAll({
            catalog: [{
                pluginId: "LazyPlug",
                pluginType: "hidden",
                runtime: {
                    lazyLoad: true
                },
                self: {
                    src: "dist/lazy.js",
                    type: "text/javascript"
                },
                transport: {
                    accept: {
                        PING: {}
                    },
                    subscribe: ["REGISTER_COMPLETE"],
                    publish: ["PONG"]
                }
            }],
            assembly: [{
                pluginId: "LazyPlug",
                presentation: {
                    placementArea: "palettes"
                },
                menus: [{
                    path: "Window/Lazy"
                }]
            }]
        });

        expect(sender.sendMessage.mock.calls.map((call) => call[0].body.name)).toEqual([
            "SESSION_INIT",
            DECLARE_PLUGIN_DEFINITION,
            "CREATE_MENU_ITEMS",
            "SESSION_FINAL"
        ]);
        expect(sender.sendMessage.mock.calls[0][0].body).toMatchObject({
            name: "SESSION_INIT",
            family: "runtime",
            room: "platform.provisioning"
        });
        expect(sender.sendMessage.mock.calls[1][0].body.meta).toMatchObject({
            pluginId: "LazyPlug",
            pluginType: "hidden",
            runtime: {
                lazyLoad: true,
                deferredEndpointAllowed: true
            },
            transport: {
                accept: {
                    PING: {
                        deferredPolicy: "buffer"
                    }
                },
                publish: {
                    PONG: {}
                },
                subscribe: {
                    REGISTER_COMPLETE: {}
                }
            }
        });
        expect(sender.sendMessage.mock.calls[2][0].body).toMatchObject({
            name: "CREATE_MENU_ITEMS",
            family: "platform-ui",
            room: "platform.ui.menu"
        });
        expect(sender.sendMessage.mock.calls[2][0].body.meta).toEqual({
            menus: [{
                path: "Window/Lazy"
            }],
            placementArea: "palettes",
            target: {
                pluginId: "LazyPlug",
                instanceId: null
            },
            pluginId: "LazyPlug",
            instanceId: null
        });
    });

    it("declares eager assembly definitions before sending them through the direct REGISTER_PLUGIN path", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = new PluginBootstrapPublisher(sender);

        publisher.publishAll({
            catalog: [{
                manifest: {
                    identity: {
                        id: "EagerPlug",
                        version: "0.1.0",
                        title: "Eager Plug"
                    },
                    runtime: {
                        visual: false,
                        lazyLoad: true,
                        deferredEndpointAllowed: true,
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
                },
                self: {
                    src: "dist/eager.js",
                    type: "module"
                }
            }],
            assembly: [{
                pluginId: "EagerPlug",
                activation: {
                    eager: true
                }
            }]
        });

        expect(sender.sendMessage.mock.calls.map((call) => call[0].body.name)).toEqual([
            "SESSION_INIT",
            DECLARE_PLUGIN_DEFINITION,
            "REGISTER_PLUGIN",
            "SESSION_FINAL"
        ]);
        expect(sender.sendMessage.mock.calls[1][0].body.meta).toMatchObject({
            pluginId: "EagerPlug",
            runtime: {
                lazyLoad: false,
                deferredEndpointAllowed: false
            }
        });
        expect(sender.sendMessage.mock.calls[2][0].body).toMatchObject({
            name: "REGISTER_PLUGIN",
            family: "runtime",
            room: "platform.provisioning"
        });
        expect(sender.sendMessage.mock.calls[2][0].body.meta).toEqual({
            target: {
                pluginId: "EagerPlug",
                instanceId: null
            },
            self: {
                src: "dist/eager.js",
                type: "module"
            }
        });
    });

    it("publishes repeated assembly entries with instance-specific targets", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = new PluginBootstrapPublisher(sender);

        publisher.publishAll({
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
                },
                menus: [{
                    path: "Window/Left Panel"
                }]
            }, {
                pluginId: "GenericPanel",
                activation: {
                    eager: true
                },
                overrides: {
                    runtime: {
                        instanceName: "rightPanel"
                    }
                },
                presentation: {
                    placementArea: "instruments"
                },
                menus: [{
                    path: "Window/Right Panel"
                }]
            }]
        });

        let definitionMessages = sender.sendMessage.mock.calls
            .map((call) => call[0])
            .filter((message) => message.body.name === DECLARE_PLUGIN_DEFINITION);
        let menuMessages = sender.sendMessage.mock.calls
            .map((call) => call[0])
            .filter((message) => message.body.name === "CREATE_MENU_ITEMS");
        let registerMessage = sender.sendMessage.mock.calls
            .map((call) => call[0])
            .find((message) => message.body.name === "REGISTER_PLUGIN");

        expect(definitionMessages.map((message) => message.body.meta.runtime.instanceName)).toEqual([
            "leftPanel",
            "rightPanel"
        ]);
        expect(menuMessages.map((message) => message.body.meta.target)).toEqual([
            {
                pluginId: "GenericPanel",
                instanceId: "leftPanel"
            },
            {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        ]);
        expect(menuMessages.map((message) => message.body.meta.placementArea)).toEqual([
            "palettes",
            "instruments"
        ]);
        expect(registerMessage.body.meta).toMatchObject({
            target: {
                pluginId: "GenericPanel",
                instanceId: "rightPanel"
            }
        });
    });

    it("publishes repeated catalog definitions by assembly instance target", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = new PluginBootstrapPublisher(sender);

        publisher.publishAll({
            catalog: [
                createTabbedPaneDefinition("leftTabs", "workspace.left.tabs", "dist/left-tabs.js"),
                createTabbedPaneDefinition("rightTabs", "workspace.right.tabs", "dist/right-tabs.js")
            ],
            assembly: [{
                pluginId: "TabbedPane",
                target: {
                    pluginId: "TabbedPane",
                    instanceId: "leftTabs"
                }
            }, {
                pluginId: "TabbedPane",
                target: {
                    pluginId: "TabbedPane",
                    instanceId: "rightTabs"
                }
            }]
        });

        let definitionMessages = sender.sendMessage.mock.calls
            .map((call) => call[0])
            .filter((message) => message.body.name === DECLARE_PLUGIN_DEFINITION);

        expect(definitionMessages.map((message) => message.body.meta.runtime.instanceName)).toEqual([
            "leftTabs",
            "rightTabs"
        ]);
        expect(definitionMessages.map((message) => message.body.meta.registerMeta.self.src)).toEqual([
            "dist/left-tabs.js",
            "dist/right-tabs.js"
        ]);
        expect(definitionMessages.map((message) => message.body.meta.transport.accept.SELECT_TAB.room)).toEqual([
            "workspace.left.tabs",
            "workspace.right.tabs"
        ]);
    });

    it("applies assembly runtime rooms to repeated external definition transport descriptors", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = new PluginBootstrapPublisher(sender);

        publisher.publishAll({
            catalog: [{
                manifest: {
                    identity: {
                        id: "GenericPanel",
                        version: "0.1.0",
                        title: "Generic Panel"
                    },
                    runtime: {
                        visual: true,
                        lazyLoad: true,
                        room: "catalog.default.panel"
                    },
                    transport: {
                        accept: {
                            OPEN: {
                                family: "command"
                            }
                        },
                        publish: {
                            PANEL_CHANGED: {
                                family: "event"
                            }
                        },
                        subscribe: {
                            THEME_CHANGED: {
                                family: "event",
                                scope: "global"
                            }
                        }
                    },
                    capabilities: [{
                        name: "panel-control",
                        scope: "room",
                        actions: ["open"]
                    }, {
                        name: "theme-registry",
                        scope: "global",
                        actions: ["read-theme"]
                    }, {
                        name: "workspace-host",
                        scope: "global",
                        room: "workspace.host",
                        actions: ["open-context"]
                    }],
                    requires: {
                        capabilities: [],
                        optionalCapabilities: []
                    }
                },
                self: {
                    src: "dist/generic-panel.js",
                    type: "module"
                }
            }],
            assembly: [{
                pluginId: "GenericPanel",
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "leftPanel"
                },
                overrides: {
                    runtime: {
                        room: "workspace.left.panel"
                    }
                }
            }, {
                pluginId: "GenericPanel",
                target: {
                    pluginId: "GenericPanel",
                    instanceId: "rightPanel"
                },
                overrides: {
                    runtime: {
                        room: "workspace.right.panel"
                    }
                }
            }]
        });

        let definitionMessages = sender.sendMessage.mock.calls
            .map((call) => call[0])
            .filter((message) => message.body.name === DECLARE_PLUGIN_DEFINITION);

        expect(definitionMessages.map((message) => message.body.meta.transport.accept.OPEN.room)).toEqual([
            "workspace.left.panel",
            "workspace.right.panel"
        ]);
        expect(definitionMessages.map((message) => message.body.meta.transport.publish.PANEL_CHANGED.room)).toEqual([
            "workspace.left.panel",
            "workspace.right.panel"
        ]);
        expect(definitionMessages.map((message) => message.body.meta.transport.subscribe.THEME_CHANGED)).toEqual([
            {
                family: "event",
                scope: "global"
            },
            {
                family: "event",
                scope: "global"
            }
        ]);
        expect(definitionMessages.map((message) => resolveDeclaredCapabilities(message.body.meta))).toEqual([
            [{
                name: "panel-control",
                scope: "room",
                actions: ["open"],
                room: "workspace.left.panel"
            }, {
                name: "theme-registry",
                scope: "global",
                actions: ["read-theme"]
            }, {
                name: "workspace-host",
                scope: "global",
                actions: ["open-context"],
                room: "workspace.host"
            }],
            [{
                name: "panel-control",
                scope: "room",
                actions: ["open"],
                room: "workspace.right.panel"
            }, {
                name: "theme-registry",
                scope: "global",
                actions: ["read-theme"]
            }, {
                name: "workspace-host",
                scope: "global",
                actions: ["open-context"],
                room: "workspace.host"
            }]
        ]);
    });

    it("does not use legacy top-level assembly placement for menu messages", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = new PluginBootstrapPublisher(sender);

        publisher.publishAll({
            catalog: [{
                pluginId: "LegacyPanel",
                pluginType: "visible",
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
                placementArea: "palettes",
                menus: [{
                    path: "Window/Legacy"
                }]
            }]
        });

        let menuMessage = sender.sendMessage.mock.calls
            .map((call) => call[0])
            .find((message) => message.body.name === "CREATE_MENU_ITEMS");

        expect(menuMessage.body.meta).toMatchObject({
            placementArea: null,
            target: {
                pluginId: "LegacyPanel",
                instanceId: null
            }
        });
    });

});
