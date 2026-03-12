import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../src/bus/BusRouter.js";
import PluginInstanceRegistry from "../../src/bus/PluginInstanceRegistry.js";
import PluginInstanceResolver from "../../src/bus/PluginInstanceResolver.js";
import PluginRuntimeCoordinator from "../../src/bus/PluginRuntimeCoordinator.js";
import {createPluginRuntimeTarget} from "../../src/bus/PluginRuntimeTarget.js";

function createAcceptedPlugin(name, handler = vi.fn()) {
    return {
        getName() {
            return name;
        },
        getTransportMessageDescriptors() {
            return {
                accept: {
                    PING: {}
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
