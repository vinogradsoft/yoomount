import {describe, expect, it} from "vitest";
import {
    createPluginRuntimeDescriptor,
    PLUGIN_RUNTIME_STATES
} from "../../src/bus/PluginRuntimeDescriptor.js";

describe("PluginRuntimeDescriptor", () => {

    it("builds one canonical runtime descriptor shape from a plugin instance", () => {
        let plugin = {
            getName() {
                return "plug.vis";
            },
            getInstanceId() {
                return "plug.vis#1";
            },
            getType() {
                return "visible";
            },
            isReady() {
                return true;
            },
            getRuntimeRoom() {
                return "workspace.panel";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        OPEN: {
                            family: "command",
                            room: "workspace.panel"
                        }
                    },
                    publish: {
                        OPENED: {
                            family: "fact",
                            room: "workspace.panel"
                        }
                    },
                    subscribe: {
                        REGISTER_COMPLETE: {}
                    }
                };
            },
            getCapabilityDeclarations() {
                return [{
                    name: "panel",
                    scope: "room",
                    room: "workspace.panel",
                    actions: ["inspect"]
                }];
            },
            getRuntimeProfile() {
                return "panel-docked";
            }
        };

        expect(createPluginRuntimeDescriptor(plugin)).toEqual({
            pluginId: "plug.vis",
            instanceId: "plug.vis#1",
            room: "workspace.panel",
            pluginType: "visible",
            runtimeState: "active",
            ready: true,
            transport: {
                accept: ["OPEN"],
                subscribe: ["REGISTER_COMPLETE"],
                publish: ["OPENED"]
            },
            transportDescriptors: {
                accept: {
                    OPEN: {
                        family: "command",
                        room: "workspace.panel"
                    }
                },
                subscribe: {
                    REGISTER_COMPLETE: {}
                },
                publish: {
                    OPENED: {
                        family: "fact",
                        room: "workspace.panel"
                    }
                }
            },
            capabilities: [{
                name: "panel",
                scope: "room",
                room: "workspace.panel",
                actions: ["inspect"]
            }],
            requirements: {
                required: [],
                optional: []
            },
            lifecycle: {
                profile: "panel-docked",
                defaultProfile: "dom-bound",
                supportedProfiles: [],
                acceptingMessages: null,
                subscriptionsEnabled: null
            }
        });
    });

    it("supports explicit runtime state overrides for future deferred/suspended providers", () => {
        let plugin = {
            getName() {
                return "plug.hidden";
            }
        };

        expect(createPluginRuntimeDescriptor(plugin, {
            runtimeState: PLUGIN_RUNTIME_STATES.DEFERRED,
            ready: false,
            acceptingMessages: false,
            subscriptionsEnabled: false
        })).toEqual({
            pluginId: "plug.hidden",
            instanceId: null,
            room: null,
            pluginType: null,
            runtimeState: "deferred",
            ready: false,
            transport: {
                accept: [],
                subscribe: [],
                publish: []
            },
            transportDescriptors: {
                accept: {},
                subscribe: {},
                publish: {}
            },
            capabilities: [],
            requirements: {
                required: [],
                optional: []
            },
            lifecycle: {
                profile: "dom-bound",
                defaultProfile: "dom-bound",
                supportedProfiles: [],
                acceptingMessages: false,
                subscriptionsEnabled: false
            }
        });
    });

    it("reads runtime state directly from the plugin when the provider exposes it", () => {
        let plugin = {
            getName() {
                return "plug.deferred";
            },
            getRuntimeState() {
                return PLUGIN_RUNTIME_STATES.DEFERRED;
            },
            isReady() {
                return false;
            }
        };

        expect(createPluginRuntimeDescriptor(plugin)).toMatchObject({
            pluginId: "plug.deferred",
            runtimeState: "deferred",
            ready: false
        });
    });

    it("reports canonical plugin id separately from a configured runtime instance name", () => {
        let plugin = {
            getPluginId() {
                return "TabbedPane";
            },
            getName() {
                return "inspectorTabs";
            },
            getInstanceId() {
                return "inspectorTabs";
            }
        };

        expect(createPluginRuntimeDescriptor(plugin)).toMatchObject({
            pluginId: "TabbedPane",
            instanceId: "inspectorTabs"
        });
    });

    it("shows normalized capability requirements from the instance definition", () => {
        let plugin = {
            getName() {
                return "style.consumer";
            },
            getRuntimeRoom() {
                return "workspace.right";
            }
        };
        let definition = {
            pluginId: "style.consumer",
            runtime: {
                room: "workspace.right"
            },
            manifest: {
                requires: {
                    capabilities: [{
                        name: "style-control",
                        scope: "room"
                    }],
                    optionalCapabilities: [{
                        name: "theme-registry",
                        scope: "global"
                    }]
                }
            }
        };

        expect(createPluginRuntimeDescriptor(plugin, {
            definition: definition
        })).toMatchObject({
            pluginId: "style.consumer",
            room: "workspace.right",
            requirements: {
                required: [{
                    name: "style-control",
                    scope: "room",
                    room: "workspace.right"
                }],
                optional: [{
                    name: "theme-registry",
                    scope: "global"
                }]
            }
        });
    });

});
