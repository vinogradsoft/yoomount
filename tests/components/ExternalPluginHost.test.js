// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import ExternalPluginHostTransportAdapter from "../../src/components/transport/ExternalPluginHostTransportAdapter.js";
import {
    EXTERNAL_PLUGIN_HOST_HIDE,
    EXTERNAL_PLUGIN_HOST_SHOW,
    EXTERNAL_PLUGIN_HOST_TOGGLE
} from "../../src/bus/PlatformUiMessageNames.js";
import BusRouter from "../../src/bus/BusRouter.js";
import PluginTransportSender from "../../src/bus/PluginTransportSender.js";
import DomBoundExternalPlugin from "../../src/bus/DomBoundExternalPlugin.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";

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

function createBus({plugin = createLivePlugin(), resolve = null, definition = null, sender = null} = {}) {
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
            return sender || {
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

class PageBuilderContextProbePlugin extends DomBoundExternalPlugin {

    constructor() {
        super({
            pluginId: "PageBuilderContextProbe",
            title: "Page Builder Context Probe",
            html: '<section data-plugin="PageBuilderContextProbe"></section>',
            room: "workspace.pageBuilder.host",
            instanceId: "pageBuilderContextProbe",
            transport: {
                publish: {
                    PAGE_BUILDER_CONTEXT_OBSERVED: {
                        family: "fact",
                        semantic: "semantic"
                    }
                }
            }
        });
        this.observedContexts = [];
    }

    onOwnerContextChanged(event, context) {
        this.observedContexts.push({
            contextId: this.getOwnerContextId(context),
            resourceUri: this.getOwnerContextValue("resourceUri", null, context),
            selectedNodeId: this.getOwnerContextValue("selectedNodeId", null, context),
            viewportId: this.getOwnerContextValue("viewportId", null, context)
        });
        this.publishOwnerContextFact("PAGE_BUILDER_CONTEXT_OBSERVED", {
            observed: true
        }, {
            context: context
        });
    }

}

describe("ExternalPluginHost", () => {

    it("binds an external plugin target and exposes root hosted state", () => {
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

        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "ReactWidget",
                instanceId: "rightReactWidget"
            },
            visible: true,
            activateDeferred: true,
            hostedRuntimeProfile: null,
            requiredRuntimeProfile: "dom-bound",
            pluginBound: true,
            pluginName: "ReactWidget",
            runtimeProfile: "dom-bound"
        });
        expect(host.isHostedPluginBound()).toBe(true);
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

    it("creates a split host with a cloned plugin definition and a new runtime instance", () => {
        let definition = {
            pluginId: "ReactWidget",
            runtime: {
                visual: true,
                lazyLoad: true,
                room: "workspace.react",
                instanceId: "reactWidgetMain",
                supportedProfiles: ["dom-bound"],
                defaultProfile: "dom-bound"
            },
            transport: {
                accept: {},
                publish: {},
                subscribe: {}
            },
            registerMeta: {
                target: {
                    pluginId: "ReactWidget",
                    instanceId: "reactWidgetMain"
                }
            }
        };
        let registry = new PluginDefinitionRegistry([definition]);
        let registeredPlugins = [];
        let resolver = {
            resolve: vi.fn(() => null),
            getPresentation: vi.fn(() => null)
        };
        let instanceResolver = {
            resolve: vi.fn((target) => target != null && target.pluginId === "ReactWidget"
                ? createLivePlugin("ReactWidget")
                : null),
            resolveByInstanceId: vi.fn(() => null)
        };
        let previousEntry = globalThis.ReactWidget;
        globalThis.ReactWidget = {
            createPlugin(factoryContext) {
                return new DomBoundExternalPlugin({
                    pluginId: factoryContext.pluginId,
                    instanceId: factoryContext.instanceId,
                    room: "workspace.react",
                    html: "<section></section>"
                });
            }
        };
        let bus = {
            getPluginReferenceResolver() {
                return resolver;
            },
            getPluginDefinitionRegistry() {
                return registry;
            },
            getPluginInstanceResolver() {
                return instanceResolver;
            },
            registerPlugin(plugin) {
                registeredPlugins.push(plugin);
                return plugin;
            },
            getSender() {
                return {
                    sendMessage() {
                        return true;
                    }
                };
            }
        };

        try {
            let host = new ExternalPluginHost();
            host.setRuntimeContract({
                pluginId: "ReactWidgetHost",
                instanceId: "reactWidgetHost",
                room: "workspace.react.host"
            });
            host.setTarget({
                pluginId: "ReactWidget",
                instanceId: "reactWidgetMain"
            });
            host.setBus(bus);

            let splitHost = host.createSplitView({
                targetContextId: "readme-split"
            });

            expect(splitHost).toBeInstanceOf(ExternalPluginHost);
            expect(splitHost).not.toBe(host);
            expect(splitHost.getTarget()).toEqual({
                pluginId: "ReactWidget",
                instanceId: "reactWidgetMain-readme-split"
            });
            expect(splitHost.getRuntimeIdentity()).toMatchObject({
                pluginId: "ReactWidgetHost",
                instanceId: "reactWidgetHost-readme-split",
                room: "workspace.react.host"
            });
            expect(registry.getDefinition({
                pluginId: "ReactWidget",
                instanceId: "reactWidgetMain-readme-split"
            })).toMatchObject({
                pluginId: "ReactWidget",
                runtime: {
                    instanceId: "reactWidgetMain-readme-split"
                },
                registerMeta: {
                    target: {
                        pluginId: "ReactWidget",
                        instanceId: "reactWidgetMain-readme-split"
                    }
                }
            });
            expect(registeredPlugins).toHaveLength(1);
            expect(registeredPlugins[0].getName()).toBe("ReactWidget");
            expect(registeredPlugins[0].getInstanceId()).toBe("reactWidgetMain-readme-split");
        } finally {
            if (previousEntry === undefined) {
                delete globalThis.ReactWidget;
            } else {
                globalThis.ReactWidget = previousEntry;
            }
        }
    });

    it("passes a stable host context to external plugin lifecycle hooks", () => {
        let definition = {
            pluginId: "MarkdownEditor",
            runtime: {
                profile: "dom-bound"
            }
        };
        let sender = {
            sendMessage: vi.fn(() => "sent")
        };
        let livePlugin = {
            ...createLivePlugin("MarkdownEditor"),
            init: vi.fn(),
            terminate: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setRuntimeContract({
            pluginId: "MarkdownEditorHost",
            instanceId: "rightMarkdownEditorHost",
            room: "workspace.markdown.host"
        });
        host.setBus(createBus({
            plugin: livePlugin,
            definition: definition,
            sender: sender
        }));

        expect(host.setTarget({
            pluginId: "MarkdownEditor",
            instanceId: "rightMarkdownEditor"
        })).toBe(true);

        expect(livePlugin.init).toHaveBeenCalledTimes(1);
        let [component, context] = livePlugin.init.mock.calls[0];
        expect(context.host).toBe(host);
        expect(context.component).toBe(component);
        expect(context.plugin).toBe(livePlugin);
        expect(context.target).toEqual({
            pluginId: "MarkdownEditor",
            instanceId: "rightMarkdownEditor"
        });
        expect(context.hostTarget).toEqual({
            pluginId: "MarkdownEditorHost",
            instanceId: "rightMarkdownEditorHost"
        });
        expect(context.room).toBe("workspace.markdown.host");
        expect(context.visible).toBe(true);
        expect(context.inserted).toBe(false);
        expect(context.runtimeProfile).toBe("dom-bound");
        expect(context.pluginDefinition).toBe(definition);
        expect(context.sender).toBe(sender);
        expect(context.element).toBeInstanceOf(HTMLElement);
        expect(context.element.getAttribute("data-plugin")).toBe("MarkdownEditor");
        expect(context.hostElement).toBeInstanceOf(HTMLElement);
        expect(context.contentElement).toBeInstanceOf(HTMLElement);
        expect(context.sendMessage({
            head: "job"
        })).toBe("sent");
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job"
        });

        expect(host.getHostedPluginContext()).toMatchObject({
            host: host,
            component: component,
            plugin: livePlugin,
            target: {
                pluginId: "MarkdownEditor",
                instanceId: "rightMarkdownEditor"
            },
            hostTarget: {
                pluginId: "MarkdownEditorHost",
                instanceId: "rightMarkdownEditorHost"
            },
            room: "workspace.markdown.host"
        });
        expect(host.getHostedPluginElement()).toBe(context.element);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            hostContextAvailable: true,
            elementAvailable: true
        });

        expect(host.clearHostedPlugin()).toBe(true);
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);
        expect(livePlugin.terminate.mock.calls[0][0]).toBe(component);
        expect(livePlugin.terminate.mock.calls[0][1].plugin).toBe(livePlugin);
        expect(host.getHostedPluginContext()).toBe(null);
    });

    it("passes owner context to external plugin lifecycle context and update hook", () => {
        let livePlugin = {
            ...createLivePlugin("MarkdownEditor"),
            init: vi.fn(),
            ownerContextChanged: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setOwnerContext({
            tabId: "markdown-readme",
            contextData: {
                resourceUri: "dev://markdown/readme.md"
            }
        });
        host.setBus(createBus({
            plugin: livePlugin
        }));

        expect(host.setTarget({
            pluginId: "MarkdownEditor",
            instanceId: "rightMarkdownEditor"
        })).toBe(true);

        let [, initContext] = livePlugin.init.mock.calls[0];
        expect(initContext.ownerContext).toMatchObject({
            tabId: "markdown-readme",
            contextData: {
                resourceUri: "dev://markdown/readme.md"
            }
        });
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            ownerContextAvailable: true
        });

        initContext.ownerContext.contextData.resourceUri = "mutated.md";
        expect(host.getOwnerContext()).toMatchObject({
            tabId: "markdown-readme",
            contextData: {
                resourceUri: "dev://markdown/readme.md"
            }
        });

        host.setOwnerContext({
            tabId: "markdown-changelog",
            contextData: {
                resourceUri: "dev://markdown/changelog.md"
            }
        });

        expect(livePlugin.ownerContextChanged).toHaveBeenCalledTimes(1);
        expect(livePlugin.ownerContextChanged.mock.calls[0][1].ownerContext).toMatchObject({
            tabId: "markdown-changelog",
            contextData: {
                resourceUri: "dev://markdown/changelog.md"
            }
        });
    });

    it("lets DOM-bound external wrappers publish facts from the latest owner context", () => {
        let sender = {
            sendMessage: vi.fn(() => true)
        };
        let livePlugin = new PageBuilderContextProbePlugin();
        let host = new ExternalPluginHost();

        host.setOwnerContext({
            contextId: "page-builder-document",
            contextData: {
                resourceUri: "iframe://page/home",
                selectedNodeId: "hero",
                viewportId: "desktop"
            }
        });
        host.setBus(createBus({
            plugin: livePlugin,
            sender: sender
        }));

        expect(host.setTarget({
            pluginId: "PageBuilderContextProbe",
            instanceId: "pageBuilderContextProbe"
        })).toBe(true);

        host.setOwnerContext({
            contextId: "page-builder-document",
            contextData: {
                resourceUri: "iframe://page/home",
                selectedNodeId: "cta-button",
                viewportId: "mobile"
            }
        });

        expect(livePlugin.observedContexts).toEqual([{
            contextId: "page-builder-document",
            resourceUri: "iframe://page/home",
            selectedNodeId: "cta-button",
            viewportId: "mobile"
        }]);
        expect(sender.sendMessage).toHaveBeenLastCalledWith({
            head: "job",
            body: {
                name: "PAGE_BUILDER_CONTEXT_OBSERVED",
                meta: {
                    resourceUri: "iframe://page/home",
                    selectedNodeId: "cta-button",
                    viewportId: "mobile",
                    observed: true,
                    contextId: "page-builder-document",
                    target: {
                        pluginId: "PageBuilderContextProbe",
                        instanceId: "pageBuilderContextProbe"
                    }
                },
                family: "fact",
                room: "workspace.pageBuilder.host",
                semantic: "semantic"
            }
        });
    });

    it("passes layout notifications to the hosted plugin without rebinding it", () => {
        let livePlugin = {
            ...createLivePlugin("MarkdownEditor"),
            init: vi.fn(),
            componentLayoutChanged: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setBus(createBus({
            plugin: livePlugin
        }));
        host.setTarget({
            pluginId: "MarkdownEditor",
            instanceId: "rightMarkdownEditor"
        });

        expect(host.notifyLayoutChanged()).toBe(true);
        expect(livePlugin.init).toHaveBeenCalledTimes(1);
        expect(livePlugin.componentLayoutChanged).toHaveBeenCalledTimes(1);
        expect(livePlugin.componentLayoutChanged.mock.calls[0][1]).toMatchObject({
            host: host,
            plugin: livePlugin,
            target: {
                pluginId: "MarkdownEditor",
                instanceId: "rightMarkdownEditor"
            }
        });
    });

    it("does not double-call DomBoundExternalPlugin layout hooks", () => {
        let livePlugin = new class LayoutProbePlugin extends DomBoundExternalPlugin {

            constructor() {
                super({
                    pluginId: "LayoutProbePlugin",
                    instanceId: "layoutProbePlugin",
                    html: '<section data-plugin="LayoutProbePlugin"></section>'
                });
                this.layoutChanged = vi.fn();
            }

            onLayoutChanged(event, context) {
                this.layoutChanged(event, context);
            }

        }();
        let host = new ExternalPluginHost();

        document.body.append(host.getHtml().get());
        host.setBus(createBus({
            plugin: livePlugin
        }));
        host.setTarget({
            pluginId: "LayoutProbePlugin",
            instanceId: "layoutProbePlugin"
        });

        expect(host.notifyLayoutChanged()).toBe(true);
        expect(livePlugin.layoutChanged).toHaveBeenCalledTimes(1);
        expect(livePlugin.layoutChanged.mock.calls[0][0]).toBe(null);
        expect(livePlugin.layoutChanged.mock.calls[0][1]).toMatchObject({
            host: host,
            plugin: livePlugin,
            target: {
                pluginId: "LayoutProbePlugin",
                instanceId: "layoutProbePlugin"
            }
        });

        host.getHtml().get().remove();
    });

    it("uses onLayoutChanged as fallback for simple hosted plugins", () => {
        let livePlugin = {
            ...createLivePlugin("SimpleLayoutPlugin"),
            init: vi.fn(),
            onLayoutChanged: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setBus(createBus({
            plugin: livePlugin
        }));
        host.setTarget({
            pluginId: "SimpleLayoutPlugin",
            instanceId: "simpleLayoutPlugin"
        });

        expect(host.notifyLayoutChanged()).toBe(true);
        expect(livePlugin.onLayoutChanged).toHaveBeenCalledTimes(1);
        expect(livePlugin.onLayoutChanged.mock.calls[0][0]).toMatchObject({
            host: host,
            plugin: livePlugin,
            target: {
                pluginId: "SimpleLayoutPlugin",
                instanceId: "simpleLayoutPlugin"
            }
        });
    });

    it("passes the live plugin sender to hosted lifecycle context when available", () => {
        let busSender = {
            sendMessage: vi.fn(() => "bus-sent")
        };
        let rawPluginMessages = [];
        let pluginSender = new PluginTransportSender({
            sendMessage(message) {
                rawPluginMessages.push(message);
                return "plugin-sent";
            }
        }, {
            MARKDOWN_READY: {
                family: "event",
                room: "workspace.markdown.events"
            }
        }, {
            source: {
                pluginId: "MarkdownEditor",
                instanceId: "rightMarkdownEditor"
            }
        });
        let pluginSenderSpy = vi.spyOn(pluginSender, "sendMessage");
        let readyMessage = {
            head: "job",
            body: {
                name: "MARKDOWN_READY",
                meta: {
                    ready: true
                }
            }
        };
        let livePlugin = {
            ...createLivePlugin("MarkdownEditor"),
            sender: pluginSender,
            init: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setBus(createBus({
            plugin: livePlugin,
            sender: busSender
        }));

        expect(host.setTarget({
            pluginId: "MarkdownEditor",
            instanceId: "rightMarkdownEditor"
        })).toBe(true);

        let [, context] = livePlugin.init.mock.calls[0];
        expect(context.sender).toBe(pluginSender);
        expect(context.sendMessage(readyMessage)).toBe(undefined);
        expect(pluginSenderSpy).toHaveBeenCalledWith(readyMessage);
        expect(rawPluginMessages).toEqual([{
            head: "job",
            body: {
                name: "MARKDOWN_READY",
                family: "event",
                room: "workspace.markdown.events",
                meta: {
                    ready: true,
                    source: {
                        pluginId: "MarkdownEditor",
                        instanceId: "rightMarkdownEditor"
                    }
                }
            }
        }]);
        expect(busSender.sendMessage).not.toHaveBeenCalled();
    });

    it("clears a hosted plugin from an inserted host without requiring DomElement html", () => {
        let livePlugin = {
            ...createLivePlugin("InsertedWidget"),
            init: vi.fn(),
            terminate: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setBus(createBus({
            plugin: livePlugin
        }));
        host.setTarget({
            pluginId: "InsertedWidget",
            instanceId: "insertedWidget"
        });

        document.body.append(host.getHtml().get());
        host.insertToDocument();

        let hostedElement = host.getHostedPluginElement();
        expect(hostedElement).toBeInstanceOf(HTMLElement);
        expect(hostedElement.isConnected).toBe(true);

        expect(() => host.setVisible(false)).not.toThrow();
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: false,
            pluginBound: false,
            pluginName: null
        });
        expect(hostedElement.isConnected).toBe(false);

        host.getHtml().remove();
        host.removeFromDocument();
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

        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "LazyReactWidget",
                instanceId: "lazyReactWidget"
            },
            pluginBound: false,
            pluginName: null,
            runtimeProfile: null
        });

        expect(host.handlePluginRegistered({
            pluginId: "LazyReactWidget",
            instanceId: "lazyReactWidget"
        })).toBe(true);

        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "LazyReactWidget",
                instanceId: "lazyReactWidget"
            },
            pluginBound: true,
            pluginName: "LazyReactWidget",
            runtimeProfile: "dom-bound"
        });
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
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "FirstWidget",
                instanceId: "firstWidget"
            },
            pluginBound: true,
            pluginName: "FirstWidget"
        });

        host.setTarget({
            pluginId: "SecondWidget",
            instanceId: "secondWidget"
        });

        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "SecondWidget",
                instanceId: "secondWidget"
            },
            pluginBound: false,
            pluginName: null,
            runtimeProfile: null
        });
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
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "EmbeddedEditor",
                instanceId: "embeddedEditor"
            },
            hostedRuntimeProfile: "always-active",
            requiredRuntimeProfile: "always-active",
            pluginBound: false
        });

        host.setBus(createBus({
            plugin: livePlugin
        }));

        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "EmbeddedEditor",
                instanceId: "embeddedEditor"
            },
            hostedRuntimeProfile: "always-active",
            requiredRuntimeProfile: "always-active",
            pluginBound: true,
            pluginName: "EmbeddedEditor",
            runtimeProfile: "always-active"
        });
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
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "HiddenWidget",
                instanceId: "hiddenWidget"
            },
            visible: false,
            pluginBound: false
        });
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
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: true,
            pluginBound: true,
            pluginName: "HiddenWidget"
        });
        expect(livePlugin.init).toHaveBeenCalledTimes(1);

        expect(host.setVisible(false)).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: false,
            pluginBound: false,
            pluginName: null
        });
        expect(host.getChildComponents()).toEqual([]);
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);

        expect(host.setVisible(true)).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: true,
            pluginBound: true,
            pluginName: "HiddenWidget"
        });
        expect(livePlugin.init).toHaveBeenCalledTimes(2);
        expect(livePlugin.terminate).toHaveBeenCalledTimes(1);
    });

    it("can keep the hosted plugin bound while the host is hidden", () => {
        let livePlugin = {
            ...createLivePlugin("RetainedEditor"),
            init: vi.fn(),
            terminate: vi.fn(),
            componentHidden: vi.fn(),
            componentVisible: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.buildFromEnvironment(createEnvironment({
            state: {
                hiddenBindingMode: "keep-bound",
                target: {
                    pluginId: "RetainedEditor",
                    instanceId: "retainedEditor"
                }
            }
        }));
        host.setBus(createBus({
            plugin: livePlugin
        }));

        let hostedContainer = host.getChildComponents()[0];
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            hiddenBindingMode: "keep-bound",
            visible: true,
            pluginBound: true,
            pluginName: "RetainedEditor"
        });
        expect(hostedContainer.getParent()).toBe(host);
        expect(hostedContainer.isVisible()).toBe(true);
        expect(livePlugin.init).toHaveBeenCalledTimes(1);

        livePlugin.componentHidden.mockClear();
        livePlugin.componentVisible.mockClear();

        expect(host.setVisible(false)).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            hiddenBindingMode: "keep-bound",
            visible: false,
            pluginBound: true,
            pluginName: "RetainedEditor"
        });
        expect(host.getChildComponents()[0]).toBe(hostedContainer);
        expect(hostedContainer.getParent()).toBe(host);
        expect(hostedContainer.isVisible()).toBe(false);
        expect(livePlugin.componentHidden).toHaveBeenCalledTimes(1);
        expect(livePlugin.terminate).not.toHaveBeenCalled();

        expect(host.setVisible(true)).toBe(true);
        expect(host.getChildComponents()[0]).toBe(hostedContainer);
        expect(hostedContainer.isVisible()).toBe(true);
        expect(livePlugin.init).toHaveBeenCalledTimes(1);
        expect(livePlugin.componentVisible).toHaveBeenCalledTimes(1);
        expect(livePlugin.terminate).not.toHaveBeenCalled();
        expect(host.toConfig()).toEqual({
            component: "ExternalPluginHost",
            role: null,
            state: {
                target: {
                    pluginId: "RetainedEditor",
                    instanceId: "retainedEditor"
                },
                hiddenBindingMode: "keep-bound"
            }
        });
    });

    it("clears a retained hidden plugin when the target changes", () => {
        let firstPlugin = {
            ...createLivePlugin("FirstEditor"),
            init: vi.fn(),
            terminate: vi.fn()
        };
        let secondPlugin = {
            ...createLivePlugin("SecondEditor"),
            init: vi.fn(),
            terminate: vi.fn()
        };
        let host = new ExternalPluginHost();

        host.setHiddenBindingMode("keep-bound");
        host.setBus(createBus({
            resolve(pluginRef) {
                return pluginRef.pluginId === "FirstEditor" ? firstPlugin : secondPlugin;
            }
        }));
        host.setTarget({
            pluginId: "FirstEditor",
            instanceId: "firstEditor"
        });
        expect(firstPlugin.init).toHaveBeenCalledTimes(1);

        expect(host.setVisible(false)).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: false,
            pluginBound: true,
            pluginName: "FirstEditor"
        });

        expect(host.setTarget({
            pluginId: "SecondEditor",
            instanceId: "secondEditor"
        })).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: false,
            pluginBound: false,
            pluginName: null,
            target: {
                pluginId: "SecondEditor",
                instanceId: "secondEditor"
            }
        });
        expect(firstPlugin.terminate).toHaveBeenCalledTimes(1);
        expect(secondPlugin.init).not.toHaveBeenCalled();

        expect(host.setVisible(true)).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: true,
            pluginBound: true,
            pluginName: "SecondEditor"
        });
        expect(secondPlugin.init).toHaveBeenCalledTimes(1);
    });

    it("accepts targeted visibility commands through the transport adapter", () => {
        let livePlugin = createLivePlugin("CommandWidget");
        let host = new ExternalPluginHost();
        let adapter = new ExternalPluginHostTransportAdapter(host);
        let target = {
            pluginId: "WidgetHost",
            instanceId: "widgetHost"
        };

        host.setRuntimeContract({
            pluginId: "WidgetHost",
            instanceId: "widgetHost",
            room: "workspace.widget.host"
        });
        host.buildFromEnvironment(createEnvironment({
            state: {
                visible: false,
                target: {
                    pluginId: "CommandWidget",
                    instanceId: "commandWidget"
                }
            }
        }));
        host.setBus(createBus({
            plugin: livePlugin
        }));

        expect(adapter.getDefaultRuntimeProfile()).toBe("always-active");
        expect(adapter.getTransportMessageDescriptors().accept[EXTERNAL_PLUGIN_HOST_SHOW]).toMatchObject({
            family: "platform-ui",
            room: "workspace.widget.host",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });
        expect(host.isVisible()).toBe(false);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: false,
            pluginBound: false,
            pluginName: null
        });

        expect(adapter.getTransportHandlers().accept[EXTERNAL_PLUGIN_HOST_SHOW]({
            meta: {
                target: target
            }
        })).toBe(true);
        expect(host.isVisible()).toBe(true);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: true,
            pluginBound: true,
            pluginName: "CommandWidget"
        });

        expect(adapter.getTransportHandlers().accept[EXTERNAL_PLUGIN_HOST_HIDE]({
            meta: {
                target: {
                    pluginId: "OtherHost",
                    instanceId: "otherHost"
                }
            }
        })).toBe(false);
        expect(host.isVisible()).toBe(true);

        expect(adapter.getTransportHandlers().accept[EXTERNAL_PLUGIN_HOST_HIDE]({
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: null
                }
            }
        })).toBe(false);
        expect(host.isVisible()).toBe(true);

        expect(adapter.getTransportHandlers().accept[EXTERNAL_PLUGIN_HOST_HIDE]({
            payload: {
                target: target
            }
        })).toBe(false);
        expect(host.isVisible()).toBe(true);

        expect(adapter.getTransportHandlers().accept[EXTERNAL_PLUGIN_HOST_TOGGLE]({
            meta: {
                target: target
            }
        })).toBe(true);
        expect(host.isVisible()).toBe(false);
        expect(host.getHostedPluginDescriptor()).toMatchObject({
            visible: false,
            pluginBound: false,
            pluginName: null
        });
    });

    it("requests visibility commands through the root component api", () => {
        let host = new ExternalPluginHost();

        host.setVisible(false);
        expect(host.requestShow()).toBe(true);
        expect(host.isVisible()).toBe(true);
        expect(host.requestShow()).toBe(true);
        expect(host.isVisible()).toBe(true);
        expect(host.requestHide()).toBe(true);
        expect(host.isVisible()).toBe(false);
        expect(host.requestToggle()).toBe(true);
        expect(host.isVisible()).toBe(true);

        let sender = {
            sendMessage: vi.fn()
        };
        host.setRuntimeContract({
            pluginId: "WidgetHost",
            instanceId: "widgetHost",
            room: "workspace.widget.host"
        });
        host.setSender(sender);

        expect(host.requestShow()).toBe(true);
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: EXTERNAL_PLUGIN_HOST_SHOW,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "WidgetHost",
                        instanceId: "widgetHost"
                    }
                },
                family: "platform-ui",
                room: "workspace.widget.host",
                semantic: "semantic",
                transient: false
            }
        });
    });

    it("routes several external host visibility targets in the same runtime room", () => {
        let firstPlugin = createLivePlugin("FirstWidget");
        let secondPlugin = createLivePlugin("SecondWidget");
        let first = new ExternalPluginHost();
        let second = new ExternalPluginHost();
        let firstAdapter = new ExternalPluginHostTransportAdapter(first);
        let secondAdapter = new ExternalPluginHostTransportAdapter(second);
        let router = new BusRouter();

        first.setRuntimeContract({
            pluginId: "WidgetHost",
            instanceId: "firstHost",
            room: "workspace.widgets.host"
        });
        second.setRuntimeContract({
            pluginId: "WidgetHost",
            instanceId: "secondHost",
            room: "workspace.widgets.host"
        });
        first.buildFromEnvironment(createEnvironment({
            state: {
                visible: false,
                target: {
                    pluginId: "FirstWidget",
                    instanceId: "firstWidget"
                }
            }
        }));
        second.buildFromEnvironment(createEnvironment({
            state: {
                visible: false,
                target: {
                    pluginId: "SecondWidget",
                    instanceId: "secondWidget"
                }
            }
        }));
        first.setBus(createBus({
            plugin: firstPlugin
        }));
        second.setBus(createBus({
            plugin: secondPlugin
        }));

        router.registerPlugin(firstAdapter);
        router.registerPlugin(secondAdapter);
        router.dispatch({
            name: EXTERNAL_PLUGIN_HOST_SHOW,
            family: "platform-ui",
            room: "workspace.widgets.host",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "firstHost"
                }
            }
        });
        router.dispatch({
            name: EXTERNAL_PLUGIN_HOST_SHOW,
            family: "platform-ui",
            room: "workspace.widgets.host",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "secondHost"
                }
            }
        });

        expect(first.isVisible()).toBe(true);
        expect(first.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "FirstWidget",
                instanceId: "firstWidget"
            },
            pluginBound: true,
            pluginName: "FirstWidget"
        });
        expect(second.isVisible()).toBe(true);
        expect(second.getHostedPluginDescriptor()).toMatchObject({
            target: {
                pluginId: "SecondWidget",
                instanceId: "secondWidget"
            },
            pluginBound: true,
            pluginName: "SecondWidget"
        });
    });
});
