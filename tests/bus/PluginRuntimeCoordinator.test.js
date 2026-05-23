import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../src/bus/BusRouter.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";
import PluginRuntimeCoordinator from "../../src/bus/PluginRuntimeCoordinator.js";
import {createPluginRuntimeTarget} from "../../src/bus/PluginRuntimeTarget.js";

function createAcceptedPlugin(name, handler = vi.fn(), {
    instanceId = null,
    room = null,
    type = null
} = {}) {
    return {
        getPluginId() {
            return name;
        },
        getName() {
            return instanceId || name;
        },
        getInstanceId() {
            return instanceId;
        },
        getType() {
            return type;
        },
        getTransportMessageDescriptors() {
            return {
                accept: {
                    PING: room != null
                        ? {
                            room: room
                        }
                        : {}
                },
                publish: {},
                subscribe: {}
            };
        },
        getTransportHandlers() {
            return {
                accept: {
                    PING: handler
                },
                subscribe: {}
            };
        }
    };
}

function createSubscriberPlugin(name, handler = vi.fn()) {
    return {
        getName() {
            return name;
        },
        getTransportMessageDescriptors() {
            return {
                accept: {},
                publish: {},
                subscribe: {
                    NOTICE: {
                        family: "fact",
                        room: "runtime.notice"
                    }
                }
            };
        },
        getTransportHandlers() {
            return {
                accept: {},
                subscribe: {
                    NOTICE: handler
                }
            };
        }
    };
}

describe("PluginRuntimeCoordinator", () => {

    it("blocks accepted message dispatch when runtime accept policy is disabled for the target instance", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let router = new BusRouter();
        let coordinator = new PluginRuntimeCoordinator(resolver, router);
        let accepted = vi.fn();
        let plugin = createAcceptedPlugin("alpha", accepted);

        router.setPluginRuntimeCoordinator(coordinator);
        registry.register(plugin);
        router.registerPlugin(plugin);

        expect(router.dispatch({
            name: "PING"
        })).toBe(true);
        expect(accepted).toHaveBeenCalledTimes(1);

        coordinator.updateAcceptPolicy({
            meta: {
                state: false,
                target: createPluginRuntimeTarget(plugin)
            }
        });

        expect(router.dispatch({
            name: "PING"
        })).toBe(false);
        expect(accepted).toHaveBeenCalledTimes(1);

        coordinator.updateAcceptPolicy({
            meta: {
                state: true,
                target: createPluginRuntimeTarget(plugin)
            }
        });

        expect(router.dispatch({
            name: "PING"
        })).toBe(true);
        expect(accepted).toHaveBeenCalledTimes(2);
    });

    it("requires instance target metadata when a runtime control target matches repeated plugin ids", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let router = new BusRouter();
        let coordinator = new PluginRuntimeCoordinator(resolver, router);
        let leftAccepted = vi.fn();
        let rightAccepted = vi.fn();
        let left = createAcceptedPlugin("pane.tabs", leftAccepted, {
            instanceId: "leftTabs",
            room: "workspace.left.tabs"
        });
        let right = createAcceptedPlugin("pane.tabs", rightAccepted, {
            instanceId: "rightTabs",
            room: "workspace.right.tabs"
        });

        router.setPluginRuntimeCoordinator(coordinator);
        registry.register(left);
        registry.register(right);
        router.registerPlugin(left);
        router.registerPlugin(right);

        expect(() => coordinator.updateAcceptPolicy({
            meta: {
                state: false,
                target: {
                    pluginId: "pane.tabs"
                }
            }
        })).toThrow('Runtime target "pane.tabs" is ambiguous; provide instanceId');

        expect(router.dispatch({
            name: "PING",
            room: "workspace.left.tabs"
        })).toBe(true);
        expect(router.dispatch({
            name: "PING",
            room: "workspace.right.tabs"
        })).toBe(true);

        coordinator.updateAcceptPolicy({
            meta: {
                state: false,
                target: createPluginRuntimeTarget(left)
            }
        });

        expect(router.dispatch({
            name: "PING",
            room: "workspace.left.tabs"
        })).toBe(false);
        expect(router.dispatch({
            name: "PING",
            room: "workspace.right.tabs"
        })).toBe(true);
        expect(leftAccepted).toHaveBeenCalledTimes(1);
        expect(rightAccepted).toHaveBeenCalledTimes(2);
    });

    it("applies session lifecycle sync to every target in session history", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let router = new BusRouter();
        let coordinator = new PluginRuntimeCoordinator(resolver, router);
        let left = createAcceptedPlugin("pane.tabs", vi.fn(), {
            instanceId: "leftTabs",
            room: "workspace.left.tabs",
            type: "visible"
        });
        let right = createAcceptedPlugin("pane.tabs", vi.fn(), {
            instanceId: "rightTabs",
            room: "workspace.right.tabs",
            type: "visible"
        });

        registry.register(left);
        registry.register(right);

        coordinator.syncSessionPlugins({
            meta: {
                history: [{
                    target: createPluginRuntimeTarget(left)
                }, {
                    target: createPluginRuntimeTarget(right)
                }]
            }
        });

        expect(coordinator.isAcceptingMessages(left)).toBe(false);
        expect(coordinator.isAcceptingMessages(right)).toBe(false);
    });

    it("rejects noncanonical top-level session history identity", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let router = new BusRouter();
        let coordinator = new PluginRuntimeCoordinator(resolver, router);
        let plugin = createAcceptedPlugin("pane.tabs", vi.fn(), {
            instanceId: "leftTabs",
            type: "visible"
        });

        registry.register(plugin);

        expect(() => coordinator.syncSessionPlugins({
            meta: {
                history: [{
                    pluginId: "pane.tabs",
                    instanceId: "leftTabs"
                }]
            }
        })).toThrow("Session history target identity must be declared in target");

        expect(coordinator.isAcceptingMessages(plugin)).toBe(true);
    });

    it("rejects noncanonical top-level runtime control identity", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let router = new BusRouter();
        let coordinator = new PluginRuntimeCoordinator(resolver, router);
        let accepted = vi.fn();
        let plugin = createAcceptedPlugin("pane.tabs", accepted, {
            instanceId: "leftTabs",
            room: "workspace.left.tabs"
        });

        router.setPluginRuntimeCoordinator(coordinator);
        registry.register(plugin);
        router.registerPlugin(plugin);

        expect(() => coordinator.updateAcceptPolicy({
            meta: {
                state: false,
                pluginId: "pane.tabs",
                instanceId: "leftTabs"
            }
        })).toThrow("Runtime control target identity must be declared in meta.target");

        expect(router.dispatch({
            name: "PING",
            room: "workspace.left.tabs"
        })).toBe(true);
        expect(accepted).toHaveBeenCalledTimes(1);

        expect(() => coordinator.updateAcceptPolicy({
            meta: {
                state: false,
                pluginId: "pane.tabs",
                target: createPluginRuntimeTarget(plugin)
            }
        })).toThrow("Runtime control target identity must be declared in meta.target");
    });

    it("subscribes and unsubscribes declared publications using runtime target resolution", () => {
        let registry = new PluginInstanceRegistry();
        let resolver = new PluginInstanceResolver(registry);
        let router = new BusRouter();
        let coordinator = new PluginRuntimeCoordinator(resolver, router);
        let publisher = {
            getName() {
                return "publisher";
            },
            getTransportMessageDescriptors() {
                return {
                    accept: {},
                    publish: {
                        NOTICE: {
                            family: "fact",
                            room: "runtime.notice"
                        }
                    },
                    subscribe: {}
                };
            }
        };
        let observed = vi.fn();
        let subscriber = createSubscriberPlugin("subscriber", observed);

        router.setPluginRuntimeCoordinator(coordinator);
        registry.register(publisher);
        registry.register(subscriber);
        router.registerPlugin(publisher);
        router.registerPlugin(subscriber);

        coordinator.updateSubscriptionPolicy({
            meta: {
                state: true,
                target: createPluginRuntimeTarget(subscriber)
            }
        });

        router.dispatch({
            name: "NOTICE",
            family: "fact",
            room: "runtime.notice",
            meta: {
                ok: true
            }
        });
        expect(observed).toHaveBeenCalledTimes(1);

        coordinator.updateSubscriptionPolicy({
            meta: {
                state: false,
                target: createPluginRuntimeTarget(subscriber)
            }
        });

        router.dispatch({
            name: "NOTICE",
            family: "fact",
            room: "runtime.notice",
            meta: {
                ok: false
            }
        });
        expect(observed).toHaveBeenCalledTimes(1);
    });

});
