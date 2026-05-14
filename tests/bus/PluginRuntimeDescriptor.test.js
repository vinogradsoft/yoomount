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
            getTransportMessageDescriptors() {
                return {
                    accept: {
                        OPEN: {}
                    },
                    publish: {
                        OPENED: {}
                    },
                    subscribe: {
                        REGISTER_COMPLETE: {}
                    }
                };
            },
            getRuntimeProfile() {
                return "panel-docked";
            }
        };

        expect(createPluginRuntimeDescriptor(plugin)).toEqual({
            pluginId: "plug.vis",
            instanceId: "plug.vis#1",
            pluginType: "visible",
            runtimeState: "active",
            ready: true,
            transport: {
                accept: ["OPEN"],
                subscribe: ["REGISTER_COMPLETE"],
                publish: ["OPENED"]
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
            pluginType: null,
            runtimeState: "deferred",
            ready: false,
            transport: {
                accept: [],
                subscribe: [],
                publish: []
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

});
