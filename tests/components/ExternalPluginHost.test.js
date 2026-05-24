// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import ExternalPluginHostTransportAdapter from "../../src/components/transport/ExternalPluginHostTransportAdapter.js";
import Plugin from "../../src/components/Plugin.js";

function createLivePlugin(name = "ReactWidget") {
    return {
        getName() {
            return name;
        },
        getTitle() {
            return name + " Title";
        },
        getHtml() {
            return "<section data-plugin=\"" + name + "\">" + name + "</section>";
        }
    };
}

function createBus({plugin = createLivePlugin(), resolve = null, definition = null} = {}) {
    let resolver = {
        resolve: resolve || vi.fn(() => plugin),
        getPresentation: vi.fn(() => ({
            title: "React Widget",
            icon: null
        }))
    };
    return {
        resolver: resolver,
        getPluginReferenceResolver() {
            return resolver;
        },
        getPluginDefinitionRegistry() {
            return {
                getDefinition() {
                    return definition;
                }
            };
        },
        getSender() {
            return {
                sendMessage() {
                    return true;
                }
            };
        }
    };
}

function createEnvironment(definition) {
    return {
        getDefinition() {
            return definition;
        },
        createComponent() {
            throw new Error("ExternalPluginHost test does not create nested config components");
        },
        notifyComponentCreated() {
            return true;
        }
    };
}

describe("ExternalPluginHost", () => {

    it("binds an external plugin target into an internal Plugin container", () => {
        let livePlugin = createLivePlugin();
        let host = new ExternalPluginHost();
        let bus = createBus({
            plugin: livePlugin
        });

        host.setBus(bus);
        expect(host.setTarget({
            pluginId: "ReactWidget",
            instanceId: "rightReactWidget"
        })).toBe(true);

        expect(host.getPluginContainer()).toBeInstanceOf(Plugin);
        expect(host.getPluginContainer().getPlugin()).toBe(livePlugin);
        expect(host.getPluginContainer().getParent()).toBe(host);
        expect(host.getChildComponents()).toEqual([host.getPluginContainer()]);
        expect(bus.resolver.resolve).toHaveBeenCalledWith({
            pluginId: "ReactWidget",
            instanceId: "rightReactWidget"
        }, {
            activateDeferred: true
        });
        expect(host.toConfig()).toEqual({
            component: "ExternalPluginHost",
            role: null,
            state: {
                target: {
                    pluginId: "ReactWidget",
                    instanceId: "rightReactWidget"
                }
            }
        });
    });

    it("rebinds deferred plugin targets when the plugin register event arrives", () => {
        let livePlugin = createLivePlugin("LazyReactWidget");
        let resolve = vi.fn((pluginRef, options = {}) => options.activateDeferred === true ? null : livePlugin);
        let host = new ExternalPluginHost();
        let bus = createBus({
            resolve: resolve
        });

        host.setBus(bus);
        host.setTarget({
            pluginId: "LazyReactWidget",
            instanceId: "lazyReactWidget"
        });

        expect(host.getPluginContainer()).toBe(null);

        expect(host.handlePluginRegistered({
            pluginId: "LazyReactWidget",
            instanceId: "lazyReactWidget"
        })).toBe(true);

        expect(host.getPluginContainer()).toBeInstanceOf(Plugin);
        expect(host.getPluginContainer().getPlugin()).toBe(livePlugin);
        expect(resolve).toHaveBeenNthCalledWith(1, {
            pluginId: "LazyReactWidget",
            instanceId: "lazyReactWidget"
        }, {
            activateDeferred: true
        });
        expect(resolve).toHaveBeenNthCalledWith(2, {
            pluginId: "LazyReactWidget",
            instanceId: "lazyReactWidget"
        }, {
            activateDeferred: false
        });
    });

    it("requires register-complete events to carry the plugin target", () => {
        let host = new ExternalPluginHost();
        let adapter = new ExternalPluginHostTransportAdapter(host);
        vi.spyOn(host, "handlePluginRegistered").mockReturnValue(true);

        expect(adapter.handlePluginRegistered({
            meta: {
                target: {
                    pluginId: "LazyReactWidget",
                    instanceId: "lazyReactWidget"
                }
            }
        })).toBe(true);
        expect(host.handlePluginRegistered).toHaveBeenCalledWith({
            pluginId: "LazyReactWidget",
            instanceId: "lazyReactWidget"
        });

        expect(adapter.handlePluginRegistered({
            meta: {
                pluginId: "LazyReactWidget",
                instanceId: "lazyReactWidget"
            }
        })).toBe(false);
        expect(host.handlePluginRegistered).toHaveBeenCalledTimes(1);
    });

    it("clears the previous plugin container when a new target is still deferred", () => {
        let firstPlugin = createLivePlugin("FirstWidget");
        let resolve = vi.fn((pluginRef) => pluginRef.pluginId === "FirstWidget" ? firstPlugin : null);
        let host = new ExternalPluginHost();
        host.setBus(createBus({
            resolve: resolve
        }));

        host.setTarget({
            pluginId: "FirstWidget",
            instanceId: "firstWidget"
        });
        expect(host.getPluginContainer()).toBeInstanceOf(Plugin);

        host.setTarget({
            pluginId: "SecondWidget",
            instanceId: "secondWidget"
        });

        expect(host.getPluginContainer()).toBe(null);
        expect(host.getChildComponents()).toEqual([]);
        expect(host.getTarget()).toEqual({
            pluginId: "SecondWidget",
            instanceId: "secondWidget"
        });
    });

    it("builds from layout state before bus binding and exports only the host state", () => {
        let livePlugin = createLivePlugin("EmbeddedEditor");
        let host = new ExternalPluginHost();
        let definition = {
            state: {
                target: {
                    pluginId: "EmbeddedEditor",
                    instanceId: "embeddedEditor"
                },
                runtimeProfile: "always-active",
                activateDeferred: false
            }
        };

        host.buildFromEnvironment(createEnvironment(definition));

        expect(host.getTarget()).toEqual({
            pluginId: "EmbeddedEditor",
            instanceId: "embeddedEditor"
        });
        expect(host.getPluginContainer()).toBe(null);

        host.setBus(createBus({
            plugin: livePlugin
        }));

        expect(host.getPluginContainer()).toBeInstanceOf(Plugin);
        expect(host.getPluginContainer().getPlugin()).toBe(livePlugin);
        expect(host.getPluginContainer().getRuntimeProfile()).toBe("always-active");
        expect(host.toConfig()).toEqual({
            component: "ExternalPluginHost",
            role: null,
            state: {
                target: {
                    pluginId: "EmbeddedEditor",
                    instanceId: "embeddedEditor"
                },
                runtimeProfile: "always-active",
                activateDeferred: false
            }
        });
    });

    it("can stay in the layout tree as a hidden external host", () => {
        let livePlugin = {
            ...createLivePlugin("HiddenWidget"),
            init: vi.fn(),
            terminate: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.buildFromEnvironment(createEnvironment({
            state: {
                visible: false,
                target: {
                    pluginId: "HiddenWidget",
                    instanceId: "hiddenWidget"
                }
            }
        }));
        host.setBus(createBus({
            plugin: livePlugin
        }));

        expect(host.isVisible()).toBe(false);
        expect(host.getHtml().get().style.display).toBe("none");
        expect(host.getPluginContainer()).toBe(null);
        expect(livePlugin.init).not.toHaveBeenCalled();
        expect(host.toConfig()).toEqual({
            component: "ExternalPluginHost",
            role: null,
            state: {
                target: {
                    pluginId: "HiddenWidget",
                    instanceId: "hiddenWidget"
                },
                visible: false
            }
        });

        expect(host.setVisible(true)).toBe(true);
        expect(host.getPluginContainer()).toBeInstanceOf(Plugin);
        expect(host.getPluginContainer().getPlugin()).toBe(livePlugin);
        expect(host.getChildComponents()).toEqual([host.getPluginContainer()]);
        expect(livePlugin.init).toHaveBeenCalledTimes(1);

        expect(host.setVisible(false)).toBe(true);
        expect(host.getPluginContainer()).toBe(null);
        expect(host.getChildComponents()).toEqual([]);
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);

        expect(host.setVisible(true)).toBe(true);
        expect(host.getPluginContainer()).toBeInstanceOf(Plugin);
        expect(host.getPluginContainer().getPlugin()).toBe(livePlugin);
        expect(livePlugin.init).toHaveBeenCalledTimes(2);
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);
    });
});
