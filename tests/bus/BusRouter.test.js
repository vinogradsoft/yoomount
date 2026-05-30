import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../src/bus/BusRouter.js";

function createDefinition({
    accept = {},
    publish = {},
    subscribe = {}
} = {}) {
    return {
        transport: {
            accept,
            publish,
            subscribe
        }
    };
}

function createAcceptingPlugin(messageName, handler = vi.fn(), descriptor = null) {
    return {
        handler,
        sender: null,
        setSender(sender) {
            this.sender = sender;
        },
        getDefinitionDescriptor() {
            return createDefinition({
                accept: {
                    [messageName]: descriptor != null ? descriptor : {}
                }
            });
        },
        getTransportHandlers() {
            return {
                accept: {
                    [messageName]: handler
                },
                subscribe: {}
            };
        }
    };
}

function createPublishingPlugin(messageNames, descriptors = {}) {
    return {
        sender: null,
        setSender(sender) {
            this.sender = sender;
        },
        getDefinitionDescriptor() {
            let publish = {};
            for (let i = 0; i < messageNames.length; i++) {
                let messageName = messageNames[i];
                publish[messageName] = descriptors[messageName] || {};
            }
            return createDefinition({
                publish
            });
        }
    };
}

function createSubscriber(messageName, handler = vi.fn(), descriptor = null) {
    return {
        handler,
        getDefinitionDescriptor() {
            return createDefinition({
                subscribe: {
                    [messageName]: descriptor != null ? descriptor : {}
                }
            });
        },
        getTransportHandlers() {
            return {
                accept: {},
                subscribe: {
                    [messageName]: handler
                }
            };
        }
    };
}

function createSubscriberWithoutHandler(messageName, descriptor = null) {
    return {
        getName() {
            return "BrokenSubscriber";
        },
        getDefinitionDescriptor() {
            return createDefinition({
                subscribe: {
                    [messageName]: descriptor != null ? descriptor : {}
                }
            });
        },
        getTransportHandlers() {
            return {
                accept: {},
                subscribe: {}
            };
        }
    };
}

function withRuntimeTarget(plugin, {
    pluginId = null,
    instanceId = null
} = {}) {
    if (pluginId != null) {
        plugin.pluginId = pluginId;
    }
    if (instanceId != null) {
        plugin.getInstanceId = () => instanceId;
    }
    return plugin;
}

describe("BusRouter", () => {

    it("owns accepted message routing and injects the configured sender into plugins", () => {
        let router = new BusRouter();
        let sender = {sendMessage: vi.fn()};
        let plugin = createAcceptingPlugin("PING");

        router.setSender(sender);
        router.registerPlugin(plugin);
        router.dispatch({name: "PING", payload: {value: 1}});

        expect(plugin.sender).toBe(sender);
        expect(plugin.handler).toHaveBeenCalledTimes(1);
        expect(plugin.handler).toHaveBeenCalledWith({name: "PING", payload: {value: 1}});
    });

    it("rejects duplicate ownership of the same accepted message name", () => {
        let router = new BusRouter();
        let first = createAcceptingPlugin("PING");
        let second = createAcceptingPlugin("PING");

        router.registerPlugin(first);

        expect(() => router.registerPlugin(second)).toThrow("Message PING already registered!");
    });

    it("rejects accepted messages without explicit transport handlers", () => {
        let router = new BusRouter();
        let plugin = {
            getName() {
                return "BrokenOwner";
            },
            getDefinitionDescriptor() {
                return createDefinition({
                    accept: {
                        PING: {}
                    }
                });
            },
            getTransportHandlers() {
                return {
                    accept: {},
                    subscribe: {}
                };
            }
        };

        expect(() => router.registerPlugin(plugin)).toThrow(
            'Plugin "BrokenOwner" declares accept message "PING" but getTransportHandlers().accept["PING"] is missing'
        );
    });

    it("allows one accepted message owner per room and dispatches exact room matches", () => {
        let router = new BusRouter();
        let editor = createAcceptingPlugin("PING", vi.fn(), {
            room: "workspace.editor"
        });
        let preview = createAcceptingPlugin("PING", vi.fn(), {
            room: "workspace.preview"
        });

        router.registerPlugin(editor);
        router.registerPlugin(preview);
        router.dispatch({name: "PING", room: "workspace.editor"});
        router.dispatch({name: "PING", room: "workspace.preview"});

        expect(editor.handler).toHaveBeenCalledTimes(1);
        expect(editor.handler).toHaveBeenCalledWith({name: "PING", room: "workspace.editor"});
        expect(preview.handler).toHaveBeenCalledTimes(1);
        expect(preview.handler).toHaveBeenCalledWith({name: "PING", room: "workspace.preview"});
    });

    it("allows one accepted message owner per owner-routed family and dispatches exact family matches", () => {
        let router = new BusRouter();
        let commandHandler = createAcceptingPlugin("PING", vi.fn(), {
            family: "command"
        });
        let requestHandler = createAcceptingPlugin("PING", vi.fn(), {
            family: "request"
        });

        router.registerPlugin(commandHandler);
        router.registerPlugin(requestHandler);
        router.dispatch({name: "PING", family: "command"});
        router.dispatch({name: "PING", family: "request"});

        expect(commandHandler.handler).toHaveBeenCalledTimes(1);
        expect(commandHandler.handler).toHaveBeenCalledWith({name: "PING", family: "command"});
        expect(requestHandler.handler).toHaveBeenCalledTimes(1);
        expect(requestHandler.handler).toHaveBeenCalledWith({name: "PING", family: "request"});
    });

    it("rejects fan-out families as accepted owner routes unless routing is explicit", () => {
        let router = new BusRouter();
        let eventHandler = createAcceptingPlugin("PING", vi.fn(), {
            family: "event"
        });
        let explicitOwnerHandler = createAcceptingPlugin("PING", vi.fn(), {
            family: "fact",
            routing: "owner"
        });

        expect(() => router.registerPlugin(eventHandler)).toThrow(
            "Message PING is fan-out routed and cannot be registered as an accepted owner route"
        );

        router.registerPlugin(explicitOwnerHandler);
        router.dispatch({name: "PING", family: "fact"});

        expect(explicitOwnerHandler.handler).toHaveBeenCalledTimes(1);
        expect(explicitOwnerHandler.handler).toHaveBeenCalledWith({name: "PING", family: "fact"});
    });

    it("does not fall back from room-specific owner dispatch to an unscoped accepted route", () => {
        let router = new BusRouter();
        let plugin = createAcceptingPlugin("PING", vi.fn(), {
            family: "command"
        });

        router.registerPlugin(plugin);

        expect(() => router.dispatch({
            name: "PING",
            family: "command",
            room: "workspace.editor"
        })).toThrow("Messages with the name PING in family command and room workspace.editor is not registered!");
        expect(plugin.handler).not.toHaveBeenCalled();
    });

    it("does not fall back from owner dispatch to the nearest declared parent room route", () => {
        let router = new BusRouter();
        let plugin = createAcceptingPlugin("PING", vi.fn(), {
            family: "command",
            room: "workspace"
        });

        router.registerPlugin(plugin);

        expect(() => router.dispatch({
            name: "PING",
            family: "command",
            room: "workspace.document.selection"
        })).toThrow("Messages with the name PING in family command and room workspace.document.selection is not registered!");
        expect(plugin.handler).not.toHaveBeenCalled();
    });

    it("does not fall back from owner family dispatch to an unclassified accepted route", () => {
        let router = new BusRouter();
        let plugin = createAcceptingPlugin("PING");

        router.registerPlugin(plugin);

        expect(() => router.dispatch({
            name: "PING",
            family: "command"
        })).toThrow("Messages with the name PING in family command is not registered!");
        expect(plugin.handler).not.toHaveBeenCalled();
    });

    it("explains why owner-routed dispatch does not use fallback routes", () => {
        let router = new BusRouter();
        let plugin = createAcceptingPlugin("PING", vi.fn(), {
            family: "command"
        });

        router.registerPlugin(plugin);

        expect(router.getRouteDiagnostics({
            name: "PING",
            family: "command",
            room: "workspace.editor"
        })).toEqual({
            name: "PING",
            family: "command",
            room: "workspace.editor",
            policy: "owner",
            allowFallback: false,
            routeFound: false,
            routeType: null,
            selected: null,
            delivery: null,
            attempts: [{
                family: "command",
                familyKey: "command",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                fallback: false,
                familyFallback: false,
                roomFallback: false,
                bucketFound: true,
                routeFound: false,
                routeType: null,
                reason: "room-route-missing"
            }]
        });
    });

    it("describes the owner target for routed owner messages", () => {
        let router = new BusRouter();
        let plugin = withRuntimeTarget(createAcceptingPlugin("PING", vi.fn(), {
            family: "command",
            room: "workspace.editor"
        }), {
            pluginId: "EditorCommands",
            instanceId: "editorCommands"
        });

        router.registerPlugin(plugin);

        expect(router.getRouteDiagnostics({
            name: "PING",
            family: "command",
            room: "workspace.editor"
        })).toMatchObject({
            routeFound: true,
            routeType: "owner",
            owner: {
                pluginId: "EditorCommands",
                instanceId: "editorCommands"
            },
            ownerRouting: {
                ownerCount: 1,
                target: null,
                targetResolved: true,
                error: null,
                selectedOwner: {
                    pluginId: "EditorCommands",
                    instanceId: "editorCommands"
                },
                owners: [{
                    pluginId: "EditorCommands",
                    instanceId: "editorCommands"
                }]
            }
        });
    });

    it("routes several owner targets on the same message family and room", () => {
        let router = new BusRouter();
        let first = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "firstHost"
        });
        let second = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "secondHost"
        });

        router.registerPlugin(first);
        router.registerPlugin(second);
        router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "firstHost"
                }
            }
        });
        router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "secondHost"
                }
            }
        });

        expect(first.handler).toHaveBeenCalledTimes(1);
        expect(second.handler).toHaveBeenCalledTimes(1);
        expect(router.getRouteDiagnostics({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "secondHost"
                }
            }
        })).toMatchObject({
            routeFound: true,
            routeType: "owner",
            owner: {
                pluginId: "WidgetHost",
                instanceId: "secondHost"
            },
            ownerRouting: {
                ownerCount: 2,
                targetResolved: true,
                selectedOwner: {
                    pluginId: "WidgetHost",
                    instanceId: "secondHost"
                },
                owners: expect.arrayContaining([
                    {
                        pluginId: "WidgetHost",
                        instanceId: "firstHost"
                    },
                    {
                        pluginId: "WidgetHost",
                        instanceId: "secondHost"
                    }
                ])
            }
        });
    });

    it("requires an unambiguous target for repeated owner routes in the same room", () => {
        let router = new BusRouter();
        let first = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "firstHost"
        });
        let second = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "secondHost"
        });

        router.registerPlugin(first);
        router.registerPlugin(second);

        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets"
        })).toThrow("Message SHOW_WIDGET has multiple owner routes; provide meta.target.instanceId");
        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost"
                }
            }
        })).toThrow("Message SHOW_WIDGET target pluginId WidgetHost is ambiguous; provide meta.target.instanceId");
        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "missingHost"
                }
            }
        })).toThrow("Message SHOW_WIDGET has no owner route for meta.target");
        expect(router.getRouteDiagnostics({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost"
                }
            }
        })).toMatchObject({
            routeFound: false,
            routeType: "owner",
            ownerRouting: {
                ownerCount: 2,
                targetResolved: false,
                error: "Message SHOW_WIDGET target pluginId WidgetHost is ambiguous; provide meta.target.instanceId"
            }
        });
    });

    it("rejects duplicate owner routes with the same runtime target", () => {
        let router = new BusRouter();
        let first = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "sameHost"
        });
        let second = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "sameHost"
        });

        router.registerPlugin(first);

        expect(() => router.registerPlugin(second)).toThrow(
            "Message SHOW_WIDGET already registered in family command and room workspace.widgets!"
        );
    });

    it("rejects targeted owner dispatch to a different single owner", () => {
        let router = new BusRouter();
        let plugin = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "firstHost"
        });

        router.registerPlugin(plugin);

        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "otherHost"
                }
            }
        })).toThrow("Message SHOW_WIDGET has no owner route for meta.target");
        expect(plugin.handler).not.toHaveBeenCalled();
    });

    it("rejects top-level target identity in owner routed message meta", () => {
        let router = new BusRouter();
        let plugin = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "firstHost"
        });

        router.registerPlugin(plugin);

        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                pluginId: "WidgetHost",
                instanceId: "firstHost"
            }
        })).toThrow("Bus message target identity must be declared in meta.target");
        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                pluginId: "WidgetHost",
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "firstHost"
                }
            }
        })).toThrow("Bus message target identity must be declared in meta.target");
        expect(() => router.getRouteDiagnostics({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                instanceName: "firstHost"
            }
        })).toThrow("Bus message target identity must be declared in meta.target");
        expect(plugin.handler).not.toHaveBeenCalled();

        router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "firstHost"
                }
            }
        });
        expect(plugin.handler).toHaveBeenCalledTimes(1);
    });

    it("unregisters one addressable owner without clearing sibling owner routes", () => {
        let router = new BusRouter();
        let first = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "firstHost"
        });
        let second = withRuntimeTarget(createAcceptingPlugin("SHOW_WIDGET", vi.fn(), {
            family: "command",
            room: "workspace.widgets"
        }), {
            pluginId: "WidgetHost",
            instanceId: "secondHost"
        });

        router.registerPlugin(first);
        router.registerPlugin(second);
        router.unregisterPlugin(first);
        router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "secondHost"
                }
            }
        });

        expect(first.handler).not.toHaveBeenCalled();
        expect(second.handler).toHaveBeenCalledTimes(1);
        expect(() => router.dispatch({
            name: "SHOW_WIDGET",
            family: "command",
            room: "workspace.widgets",
            meta: {
                target: {
                    pluginId: "WidgetHost",
                    instanceId: "firstHost"
                }
            }
        })).toThrow("Message SHOW_WIDGET has no owner route for meta.target");
    });

    it("keeps room fallback for unclassified accepted routes", () => {
        let router = new BusRouter();
        let plugin = createAcceptingPlugin("PING");

        router.registerPlugin(plugin);
        router.dispatch({name: "PING", room: "workspace.editor"});

        expect(plugin.handler).toHaveBeenCalledTimes(1);
        expect(plugin.handler).toHaveBeenCalledWith({name: "PING", room: "workspace.editor"});
    });

    it("fans out published messages to subscribers and removes them through unsubscribe", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let subscriber = createSubscriber("TOPIC_CHANGED");

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(subscriber);
        router.dispatch({name: "TOPIC_CHANGED", payload: {version: 1}});

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({name: "TOPIC_CHANGED", payload: {version: 1}});

        router.unsubscribeMessage(subscriber, "TOPIC_CHANGED");
        router.dispatch({name: "TOPIC_CHANGED", payload: {version: 2}});

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
    });

    it("allows fan-out subscribers to register before publishers", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic"
            }
        });
        let subscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            room: "workspace.topic"
        });

        router.subscribeDeclaredMessages(subscriber);
        expect(router.getRouteTableDiagnostics()).toMatchObject({
            routes: expect.arrayContaining([
                expect.objectContaining({
                    name: "TOPIC_CHANGED",
                    routeType: "fan-out",
                    publisher: {
                        pluginId: null,
                        instanceId: null
                    },
                    subscriberCount: 1
                })
            ])
        });

        router.registerPlugin(publisher);
        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic",
            payload: {
                version: 1
            }
        });

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic",
            payload: {
                version: 1
            }
        });
    });

    it("delivers branch subscribers registered before exact room publishers", () => {
        let router = new BusRouter();
        let subscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            room: "workspace.topic",
            scope: "branch"
        });
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic.details"
            }
        });

        router.subscribeDeclaredMessages(subscriber);
        router.registerPlugin(publisher);
        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic.details",
            payload: {
                version: 1
            }
        });

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic.details",
            payload: {
                version: 1
            }
        });
    });

    it("delivers global subscribers registered before exact room publishers", () => {
        let router = new BusRouter();
        let subscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            scope: "global"
        });
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic"
            }
        });

        router.subscribeDeclaredMessages(subscriber);
        router.registerPlugin(publisher);
        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic"
        });

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic"
        });
    });

    it("diagnoses aggregate fan-out delivery across exact publisher and broad subscriber routes", () => {
        let router = new BusRouter();
        let publisher = withRuntimeTarget(createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic.details"
            }
        }), {
            pluginId: "TopicPublisher",
            instanceId: "topicPublisher"
        });
        let branchSubscriber = withRuntimeTarget(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            room: "workspace.topic",
            scope: "branch"
        }), {
            pluginId: "BranchTopicObserver",
            instanceId: "branchTopicObserver"
        });
        let globalSubscriber = withRuntimeTarget(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            scope: "global"
        }), {
            pluginId: "GlobalTopicObserver",
            instanceId: "globalTopicObserver"
        });

        router.subscribeDeclaredMessages(branchSubscriber);
        router.subscribeDeclaredMessages(globalSubscriber);
        router.registerPlugin(publisher);

        let diagnostics = router.getRouteDiagnostics({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic.details"
        });

        expect(diagnostics).toMatchObject({
            routeFound: true,
            routeType: "fan-out",
            routeMatchCount: 3,
            publisher: {
                pluginId: "TopicPublisher",
                instanceId: "topicPublisher"
            },
            publisherCount: 1,
            selected: {
                family: "fact",
                room: "workspace.topic.details",
                fallback: false
            },
            delivery: {
                routeCount: 2,
                subscriberCount: 2,
                routes: expect.arrayContaining([
                    expect.objectContaining({
                        scope: "branch",
                        room: "workspace.topic",
                        subscribers: [{
                            pluginId: "BranchTopicObserver",
                            instanceId: "branchTopicObserver"
                        }]
                    }),
                    expect.objectContaining({
                        scope: "global",
                        room: null,
                        subscribers: [{
                            pluginId: "GlobalTopicObserver",
                            instanceId: "globalTopicObserver"
                        }]
                    })
                ])
            },
            routeMatches: [
                expect.objectContaining({
                    publisher: {
                        pluginId: "TopicPublisher",
                        instanceId: "topicPublisher"
                    },
                    publisherCount: 1,
                    delivery: expect.objectContaining({
                        routeCount: 0,
                        subscriberCount: 0
                    })
                }),
                expect.objectContaining({
                    publisherCount: 0,
                    delivery: expect.objectContaining({
                        routeCount: 1,
                        subscriberCount: 1
                    })
                }),
                expect.objectContaining({
                    publisherCount: 0,
                    delivery: expect.objectContaining({
                        routeCount: 1,
                        subscriberCount: 1
                    })
                })
            ]
        });
    });

    it("prunes subscriber-created fan-out routes after the last subscriber leaves", () => {
        let router = new BusRouter();
        let subscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            room: "workspace.topic"
        });

        router.subscribeDeclaredMessages(subscriber);
        router.unsubscribeMessage(subscriber, "TOPIC_CHANGED", {
            family: "fact",
            room: "workspace.topic"
        });

        expect(router.getRouteTableDiagnostics().routeCount).toBe(0);
        expect(() => router.dispatch({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic"
        })).toThrow("Messages with the name TOPIC_CHANGED in family fact and room workspace.topic is not registered!");
    });

    it("allows repeated publishers for the same fan-out route", () => {
        let router = new BusRouter();
        let firstPublisher = withRuntimeTarget(createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic"
            }
        }), {
            pluginId: "TopicPublisher",
            instanceId: "topicPublisherA"
        });
        let secondPublisher = withRuntimeTarget(createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic"
            }
        }), {
            pluginId: "TopicPublisher",
            instanceId: "topicPublisherB"
        });
        let subscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "fact",
            room: "workspace.topic"
        });

        router.registerPlugin(firstPublisher);
        router.registerPlugin(secondPublisher);
        router.subscribeDeclaredMessages(subscriber);
        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic",
            payload: {
                version: 1
            }
        });

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(router.getRouteTableDiagnostics()).toMatchObject({
            routes: expect.arrayContaining([
                expect.objectContaining({
                    name: "TOPIC_CHANGED",
                    routeType: "fan-out",
                    publisherCount: 2,
                    publishers: [
                        {
                            pluginId: "TopicPublisher",
                            instanceId: "topicPublisherA"
                        },
                        {
                            pluginId: "TopicPublisher",
                            instanceId: "topicPublisherB"
                        }
                    ]
                })
            ])
        });

        router.unregisterPlugin(firstPublisher);
        router.dispatch({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic",
            payload: {
                version: 2
            }
        });

        expect(subscriber.handler).toHaveBeenCalledTimes(2);
        expect(router.getRouteTableDiagnostics()).toMatchObject({
            routes: expect.arrayContaining([
                expect.objectContaining({
                    name: "TOPIC_CHANGED",
                    publisher: {
                        pluginId: "TopicPublisher",
                        instanceId: "topicPublisherB"
                    }
                })
            ])
        });
    });

    it("rejects subscriptions without explicit transport handlers", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let subscriber = createSubscriberWithoutHandler("TOPIC_CHANGED");

        router.registerPlugin(publisher);

        expect(() => router.subscribeDeclaredMessages(subscriber)).toThrow(
            'Plugin "BrokenSubscriber" declares subscribe message "TOPIC_CHANGED" but getTransportHandlers().subscribe["TOPIC_CHANGED"] is missing'
        );
    });

    it("rejects owner-routed subscriptions unless routing is explicit fan-out", () => {
        let router = new BusRouter();
        let commandSubscriber = createSubscriber("RUN_COMMAND", vi.fn(), {
            family: "command"
        });
        let explicitFanOutPublisher = createPublishingPlugin(["COMMAND_OBSERVED"], {
            COMMAND_OBSERVED: {
                family: "command",
                routing: "fan-out"
            }
        });
        let explicitFanOutSubscriber = createSubscriber("COMMAND_OBSERVED", vi.fn(), {
            family: "command",
            routing: "fan-out"
        });

        expect(() => router.subscribeDeclaredMessages(commandSubscriber)).toThrow(
            "Message RUN_COMMAND is owner routed and cannot be registered as a fan-out subscription"
        );

        router.subscribeDeclaredMessages(explicitFanOutSubscriber);
        router.registerPlugin(explicitFanOutPublisher);
        router.dispatch({name: "COMMAND_OBSERVED", family: "command"});

        expect(explicitFanOutSubscriber.handler).toHaveBeenCalledTimes(1);
    });

    it("keeps owner-routed publish descriptors as sender declarations unless routing is explicit fan-out", () => {
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let commandPublisher = createPublishingPlugin(["RUN_COMMAND"], {
            RUN_COMMAND: {
                family: "command",
                room: "workspace.commands"
            }
        });
        let commandTarget = withRuntimeTarget(createAcceptingPlugin("RUN_COMMAND", vi.fn(), {
            family: "command",
            room: "workspace.commands"
        }), {
            pluginId: "CommandTarget",
            instanceId: "commandTarget"
        });
        let explicitFanOutPublisher = createPublishingPlugin(["COMMAND_OBSERVED"], {
            COMMAND_OBSERVED: {
                family: "command",
                routing: "fan-out"
            }
        });
        let subscriber = createSubscriber("COMMAND_OBSERVED", vi.fn(), {
            family: "command",
            routing: "fan-out"
        });

        router.setSender(sender);
        router.registerPlugin(commandTarget);
        expect(() => router.registerPlugin(commandPublisher)).not.toThrow();
        commandPublisher.sender.sendMessage({
            head: "job",
            body: {
                name: "RUN_COMMAND",
                meta: {
                    target: {
                        pluginId: "CommandTarget",
                        instanceId: "commandTarget"
                    },
                    value: 1
                }
            }
        });
        router.dispatch({
            name: "RUN_COMMAND",
            family: "command",
            room: "workspace.commands",
            meta: {
                target: {
                    pluginId: "CommandTarget",
                    instanceId: "commandTarget"
                }
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "RUN_COMMAND",
                meta: {
                    target: {
                        pluginId: "CommandTarget",
                        instanceId: "commandTarget"
                    },
                    value: 1
                },
                family: "command",
                room: "workspace.commands"
            }
        });
        expect(commandTarget.handler).toHaveBeenCalledTimes(1);

        router.registerPlugin(explicitFanOutPublisher);
        router.subscribeDeclaredMessages(subscriber);
        router.dispatch({name: "COMMAND_OBSERVED", family: "command"});

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({name: "COMMAND_OBSERVED", family: "command"});
    });

    it("injects a plugin sender that enriches raw publish messages from declared transport descriptors", () => {
        let router = new BusRouter();
        let sender = {
            sendMessage: vi.fn()
        };
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.palette"
            }
        });

        router.setSender(sender);
        router.registerPlugin(publisher);
        publisher.sender.sendMessage({
            head: "job",
            body: {
                name: "TOPIC_CHANGED",
                meta: {
                    version: 1
                },
                priority: 1
            }
        });

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "TOPIC_CHANGED",
                meta: {
                    version: 1
                },
                family: "fact",
                room: "workspace.palette",
                priority: 1
            }
        });
    });

    it("matches exact room subscribers only on the declared room and uses explicit global observers", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let roomSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            room: "workspace.editor",
            scope: "exact"
        });
        let globalSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            scope: "global"
        });

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(roomSubscriber);
        router.subscribeDeclaredMessages(globalSubscriber);

        router.dispatch({name: "TOPIC_CHANGED", room: "workspace.editor", payload: {version: 1}});
        router.dispatch({name: "TOPIC_CHANGED", room: "workspace.preview", payload: {version: 2}});
        router.dispatch({name: "TOPIC_CHANGED", payload: {version: 3}});

        expect(roomSubscriber.handler).toHaveBeenCalledTimes(1);
        expect(roomSubscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            room: "workspace.editor",
            payload: {version: 1}
        });
        expect(globalSubscriber.handler).toHaveBeenCalledTimes(3);
    });

    it("explains fan-out route fallback and subscriber scope matches", () => {
        let router = new BusRouter();
        let publisher = Object.assign(createPublishingPlugin(["TOPIC_CHANGED"]), {
            pluginId: "TopicPublisher",
            getInstanceId() {
                return "topicPublisher";
            }
        });
        let exactSubscriber = Object.assign(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            room: "workspace.editor.panel",
            scope: "exact"
        }), {
            pluginId: "ExactObserver",
            getInstanceId() {
                return "exactObserver";
            }
        });
        let branchSubscriber = Object.assign(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            room: "workspace.editor",
            scope: "branch"
        }), {
            pluginId: "BranchObserver",
            getInstanceId() {
                return "branchObserver";
            }
        });
        let globalSubscriber = Object.assign(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            scope: "global"
        }), {
            pluginId: "GlobalObserver",
            getInstanceId() {
                return "globalObserver";
            }
        });

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(exactSubscriber);
        router.subscribeDeclaredMessages(branchSubscriber);
        router.subscribeDeclaredMessages(globalSubscriber);

        let diagnostics = router.getRouteDiagnostics({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor.panel"
        });

        expect(diagnostics).toMatchObject({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor.panel",
            policy: "fan-out",
            allowFallback: true,
            routeFound: true,
            routeType: "fan-out",
            selected: {
                family: null,
                familyKey: "__unclassified__",
                room: null,
                roomKey: "__unscoped__",
                fallback: true,
                familyFallback: true,
                roomFallback: true,
                routeFound: true,
                routeType: "fan-out",
                reason: "matched"
            },
            delivery: {
                name: "TOPIC_CHANGED",
                family: "event",
                room: "workspace.editor.panel",
                routeCount: 3,
                subscriberCount: 3
            },
            publisher: {
                pluginId: "TopicPublisher",
                instanceId: "topicPublisher"
            }
        });
        expect(diagnostics.attempts.map((attempt) => attempt.reason)).toEqual([
            "family-route-missing",
            "family-route-missing",
            "family-route-missing",
            "family-route-missing",
            "room-route-missing",
            "room-route-missing",
            "room-route-missing",
            "matched"
        ]);
        expect(diagnostics.delivery.routes).toEqual(expect.arrayContaining([
            expect.objectContaining({
                family: null,
                familyKey: "__unclassified__",
                scope: "exact",
                room: "workspace.editor.panel",
                roomKey: "workspace.editor.panel",
                familyFallback: true,
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "ExactObserver",
                    instanceId: "exactObserver"
                }]
            }),
            expect.objectContaining({
                family: null,
                familyKey: "__unclassified__",
                scope: "branch",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                familyFallback: true,
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "BranchObserver",
                    instanceId: "branchObserver"
                }]
            }),
            expect.objectContaining({
                family: null,
                familyKey: "__unclassified__",
                scope: "global",
                room: null,
                roomKey: "__unscoped__",
                familyFallback: true,
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "GlobalObserver",
                    instanceId: "globalObserver"
                }]
            })
        ]));
    });

    it("describes the registered routing table", () => {
        let router = new BusRouter();
        let owner = Object.assign(createAcceptingPlugin("RUN_COMMAND", vi.fn(), {
            family: "command",
            room: "workspace.editor"
        }), {
            pluginId: "EditorCommands",
            getInstanceId() {
                return "editorCommands";
            }
        });
        let publisher = Object.assign(createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "event",
                room: "workspace.editor"
            }
        }), {
            pluginId: "TopicPublisher",
            getInstanceId() {
                return "topicPublisher";
            }
        });
        let subscriber = Object.assign(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "event",
            room: "workspace.editor",
            scope: "branch"
        }), {
            pluginId: "TopicObserver",
            getInstanceId() {
                return "topicObserver";
            }
        });

        router.registerPlugin(owner);
        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(subscriber);

        expect(router.getRouteTableDiagnostics()).toEqual({
            routeCount: 2,
            ownerRouteCount: 1,
            fanOutRouteCount: 1,
            unknownRouteCount: 0,
            unscopedRouteCount: 0,
            subscriptionRouteCount: 1,
            subscriptionSubscriberCount: 1,
            unscopedSubscriptionRouteCount: 0,
            unscopedSubscriptionSubscriberCount: 0,
            globalSubscriptionRouteCount: 0,
            globalSubscriptionSubscriberCount: 0,
            coverage: {
                unscopedRouteCount: 0,
                subscriptionRouteCount: 1,
                subscriptionSubscriberCount: 1,
                unscopedSubscriptionRouteCount: 0,
                unscopedSubscriptionSubscriberCount: 0,
                globalSubscriptionRouteCount: 0,
                globalSubscriptionSubscriberCount: 0,
                unscopedRoutes: [],
                unscopedSubscriptionRoutes: [],
                globalSubscriptionRoutes: []
            },
            roomCount: 1,
            roomSummaries: [{
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeCount: 2,
                ownerRouteCount: 1,
                fanOutRouteCount: 1,
                unknownRouteCount: 0,
                subscriptionRouteCount: 1,
                subscriberCount: 1
            }],
            routes: [{
                name: "RUN_COMMAND",
                family: "command",
                familyKey: "command",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeType: "owner",
                owner: {
                    pluginId: "EditorCommands",
                    instanceId: "editorCommands"
                }
            }, {
                name: "TOPIC_CHANGED",
                family: "event",
                familyKey: "event",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeType: "fan-out",
                publisher: {
                    pluginId: "TopicPublisher",
                    instanceId: "topicPublisher"
                },
                subscriptionRouteCount: 1,
                subscriberCount: 1,
                subscriptions: [{
                    name: "TOPIC_CHANGED",
                    family: "event",
                    familyKey: "event",
                    scope: "branch",
                    room: "workspace.editor",
                    roomKey: "workspace.editor",
                    subscriberCount: 1,
                    subscribers: [{
                        pluginId: "TopicObserver",
                        instanceId: "topicObserver"
                    }]
                }]
            }]
        });
    });

    it("summarizes route table by route and subscription room", () => {
        let router = new BusRouter();
        let publisher = withRuntimeTarget(createPublishingPlugin(["TOPIC_CHANGED"]), {
            pluginId: "TopicPublisher",
            instanceId: "topicPublisher"
        });
        let branchSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "event",
            room: "workspace.editor",
            scope: "branch"
        });
        let globalSubscriber = withRuntimeTarget(createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "event",
            scope: "global"
        }), {
            pluginId: "GlobalTopicObserver",
            instanceId: "globalTopicObserver"
        });

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(branchSubscriber);
        router.subscribeDeclaredMessages(globalSubscriber);

        let diagnostics = router.getRouteTableDiagnostics();

        expect(diagnostics).toMatchObject({
            routeCount: 1,
            fanOutRouteCount: 1,
            unscopedRouteCount: 1,
            subscriptionRouteCount: 2,
            subscriptionSubscriberCount: 2,
            unscopedSubscriptionRouteCount: 1,
            unscopedSubscriptionSubscriberCount: 1,
            globalSubscriptionRouteCount: 1,
            globalSubscriptionSubscriberCount: 1,
            roomCount: 2
        });
        expect(diagnostics.coverage).toMatchObject({
            unscopedRouteCount: 1,
            subscriptionRouteCount: 2,
            subscriptionSubscriberCount: 2,
            unscopedSubscriptionRouteCount: 1,
            unscopedSubscriptionSubscriberCount: 1,
            globalSubscriptionRouteCount: 1,
            globalSubscriptionSubscriberCount: 1,
            unscopedRoutes: [expect.objectContaining({
                name: "TOPIC_CHANGED",
                routeType: "fan-out",
                publisher: {
                    pluginId: "TopicPublisher",
                    instanceId: "topicPublisher"
                },
                subscriberCount: 2
            })],
            unscopedSubscriptionRoutes: [expect.objectContaining({
                name: "TOPIC_CHANGED",
                family: "event",
                scope: "global",
                room: null,
                roomKey: "__unscoped__",
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "GlobalTopicObserver",
                    instanceId: "globalTopicObserver"
                }]
            })],
            globalSubscriptionRoutes: [expect.objectContaining({
                name: "TOPIC_CHANGED",
                family: "event",
                scope: "global",
                room: null,
                roomKey: "__unscoped__",
                subscriberCount: 1,
                subscribers: [{
                    pluginId: "GlobalTopicObserver",
                    instanceId: "globalTopicObserver"
                }]
            })]
        });
        expect(diagnostics.coverage.globalSubscriptionRoutes[0].route).toMatchObject({
            name: "TOPIC_CHANGED",
            routeType: "fan-out",
            publisher: {
                pluginId: "TopicPublisher",
                instanceId: "topicPublisher"
            }
        });
        expect(diagnostics.roomSummaries).toEqual(expect.arrayContaining([
            expect.objectContaining({
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeCount: 0,
                fanOutRouteCount: 0,
                subscriptionRouteCount: 1,
                subscriberCount: 1
            }),
            expect.objectContaining({
                room: null,
                roomKey: "__unscoped__",
                routeCount: 1,
                fanOutRouteCount: 1,
                subscriptionRouteCount: 1,
                subscriberCount: 1
            })
        ]));
    });

    it("includes branch subscribers for descendant published messages", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let parentSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            room: "workspace",
            scope: "branch"
        });

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(parentSubscriber);
        router.dispatch({name: "TOPIC_CHANGED", room: "workspace.document.selection", payload: {version: 1}});

        expect(parentSubscriber.handler).toHaveBeenCalledTimes(1);
        expect(parentSubscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            room: "workspace.document.selection",
            payload: {version: 1}
        });
    });

    it("rejects room-match syntax in transport subscriber rooms", () => {
        let router = new BusRouter();
        let subscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            room: "workspace/**",
            scope: "branch"
        });

        expect(() => router.subscribeDeclaredMessages(subscriber))
            .toThrow("Transport message TOPIC_CHANGED.room must be a plain room path");
    });

    it("does not include exact parent-room subscribers for descendant published messages", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let parentSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            room: "workspace",
            scope: "exact"
        });

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(parentSubscriber);
        router.dispatch({name: "TOPIC_CHANGED", room: "workspace.document.selection", payload: {version: 1}});

        expect(parentSubscriber.handler).not.toHaveBeenCalled();
    });

    it("does not use unscoped exact subscribers as room-wide observers", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let unscopedSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            scope: "exact"
        });

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(unscopedSubscriber);
        router.dispatch({name: "TOPIC_CHANGED", room: "workspace.editor", payload: {version: 1}});
        router.dispatch({name: "TOPIC_CHANGED", payload: {version: 2}});

        expect(unscopedSubscriber.handler).toHaveBeenCalledTimes(1);
        expect(unscopedSubscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            payload: {version: 2}
        });
    });

    it("matches fan-out family-scoped subscribers exactly and still includes unclassified subscribers", () => {
        let router = new BusRouter();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let eventSubscriber = createSubscriber("TOPIC_CHANGED", vi.fn(), {
            family: "event"
        });
        let unclassifiedSubscriber = createSubscriber("TOPIC_CHANGED");

        router.registerPlugin(publisher);
        router.subscribeDeclaredMessages(eventSubscriber);
        router.subscribeDeclaredMessages(unclassifiedSubscriber);

        router.dispatch({name: "TOPIC_CHANGED", family: "event", payload: {version: 1}});

        expect(eventSubscriber.handler).toHaveBeenCalledTimes(1);
        expect(eventSubscriber.handler).toHaveBeenCalledWith({
            name: "TOPIC_CHANGED",
            family: "event",
            payload: {version: 1}
        });
        expect(unclassifiedSubscriber.handler).toHaveBeenCalledTimes(1);
    });

    it("preserves publication subscribers when replacing a publisher", () => {
        let router = new BusRouter();
        let sender = {sendMessage: vi.fn()};
        let currentPublisher = Object.assign(createPublishingPlugin(["TOPIC_CHANGED"]), {
            pluginId: "TopicPublisher",
            getInstanceId() {
                return "topicPublisherOld";
            }
        });
        let nextPublisher = Object.assign(
            createPublishingPlugin(["TOPIC_CHANGED"]),
            createAcceptingPlugin("PING"),
            {
                pluginId: "TopicPublisher",
                getInstanceId() {
                    return "topicPublisherNext";
                }
            }
        );
        nextPublisher.getDefinitionDescriptor = () => createDefinition({
            accept: {
                PING: {}
            },
            publish: {
                TOPIC_CHANGED: {}
            }
        });
        let subscriber = createSubscriber("TOPIC_CHANGED");

        router.setSender(sender);
        router.registerPlugin(currentPublisher);
        router.subscribeDeclaredMessages(subscriber);
        router.replacePlugin(currentPublisher, nextPublisher);

        router.dispatch({name: "TOPIC_CHANGED", payload: {version: 2}});
        router.dispatch({name: "PING", payload: {probe: true}});

        expect(nextPublisher.sender).not.toBe(sender);
        expect(typeof nextPublisher.sender.sendMessage).toBe("function");
        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({name: "TOPIC_CHANGED", payload: {version: 2}});
        expect(nextPublisher.handler).toHaveBeenCalledTimes(1);
        expect(nextPublisher.handler).toHaveBeenCalledWith({name: "PING", payload: {probe: true}});
        expect(router.getRouteTableDiagnostics()).toMatchObject({
            routes: expect.arrayContaining([
                expect.objectContaining({
                    name: "TOPIC_CHANGED",
                    routeType: "fan-out",
                    publisher: {
                        pluginId: "TopicPublisher",
                        instanceId: "topicPublisherNext"
                    }
                })
            ])
        });
    });

    it("retains fan-out subscribers across publisher unregister and later publisher registration", () => {
        let router = new BusRouter();
        let currentPublisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let nextPublisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let subscriber = createSubscriber("TOPIC_CHANGED");

        router.registerPlugin(currentPublisher);
        router.subscribeDeclaredMessages(subscriber);
        router.unregisterPlugin(currentPublisher);
        router.registerPlugin(nextPublisher);
        router.dispatch({name: "TOPIC_CHANGED", payload: {version: 3}});

        expect(subscriber.handler).toHaveBeenCalledTimes(1);
        expect(subscriber.handler).toHaveBeenCalledWith({name: "TOPIC_CHANGED", payload: {version: 3}});
    });

});
