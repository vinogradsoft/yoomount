import {describe, expect, it, vi} from "vitest";
import PluginBootstrapPublisher from "../../src/bootstrap/PluginBootstrapPublisher.js";
import {DECLARE_PLUGIN_DEFINITION} from "../../src/bus/DeferredPluginMessageNames.js";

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
                placementArea: "palettes",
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
            pluginId: "LazyPlug"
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
            pluginId: "EagerPlug",
            self: {
                src: "dist/eager.js",
                type: "module"
            }
        });
    });

});
