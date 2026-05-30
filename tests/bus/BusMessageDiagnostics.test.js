// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Bus from "../../src/bus/Bus.js";
import {createBusRouteDiagnosticSummary} from "../../src/bus/BusMessageDiagnostics.js";

function createDefinition({
    publish = {},
    subscribe = {}
} = {}) {
    return {
        transport: {
            accept: {},
            publish,
            subscribe
        }
    };
}

function createPublishingPlugin(messageNames, descriptors = {}) {
    return {
        pluginId: "TopicPublisher",
        getInstanceId() {
            return "topicPublisher";
        },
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

function createSubscriber(pluginId, instanceId, messageName, descriptor = null) {
    return {
        pluginId: pluginId,
        getInstanceId() {
            return instanceId;
        },
        handler: vi.fn(),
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
                    [messageName]: this.handler
                }
            };
        }
    };
}

describe("BusMessageDiagnostics", () => {

    it("adds a route summary to bus message diagnostics", () => {
        let bus = new Bus();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"]);
        let exactSubscriber = createSubscriber("ExactObserver", "exactObserver", "TOPIC_CHANGED", {
            room: "workspace.editor.panel",
            scope: "exact"
        });
        let branchSubscriber = createSubscriber("BranchObserver", "branchObserver", "TOPIC_CHANGED", {
            room: "workspace.editor",
            scope: "branch"
        });

        bus.registerPlugin(publisher);
        bus.getMessageRouter().subscribeDeclaredMessages(exactSubscriber);
        bus.getMessageRouter().subscribeDeclaredMessages(branchSubscriber);

        let diagnostics = bus.getMessageDiagnostics({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor.panel"
        });

        expect(diagnostics.routeSummary).toEqual({
            name: "TOPIC_CHANGED",
            family: "event",
            room: "workspace.editor.panel",
            policy: "fan-out",
            routeFound: true,
            routeType: "fan-out",
            allowFallback: true,
            fallbackUsed: true,
            familyFallbackUsed: true,
            roomFallbackUsed: true,
            attemptCount: 8,
            recipientCount: 2,
            owner: null,
            publisher: {
                pluginId: "TopicPublisher",
                instanceId: "topicPublisher"
            },
            deliveryRouteCount: 2,
            subscriberCount: 2,
            deliveryScopes: ["exact", "branch"],
            deliveryRoomKeys: ["workspace.editor.panel", "workspace.editor"],
            ownerRouting: null,
            selected: {
                family: null,
                familyKey: "__unclassified__",
                room: null,
                roomKey: "__unscoped__",
                routeType: "fan-out",
                fallback: true,
                familyFallback: true,
                roomFallback: true,
                reason: "matched"
            }
        });
    });

    it("summarizes aggregate fan-out delivery across broad subscriber routes", () => {
        let bus = new Bus();
        let publisher = createPublishingPlugin(["TOPIC_CHANGED"], {
            TOPIC_CHANGED: {
                family: "fact",
                room: "workspace.topic.details"
            }
        });
        let branchSubscriber = createSubscriber("BranchObserver", "branchObserver", "TOPIC_CHANGED", {
            family: "fact",
            room: "workspace.topic",
            scope: "branch"
        });
        let globalSubscriber = createSubscriber("GlobalObserver", "globalObserver", "TOPIC_CHANGED", {
            family: "fact",
            scope: "global"
        });

        bus.getMessageRouter().subscribeDeclaredMessages(branchSubscriber);
        bus.getMessageRouter().subscribeDeclaredMessages(globalSubscriber);
        bus.registerPlugin(publisher);

        let diagnostics = bus.getMessageDiagnostics({
            name: "TOPIC_CHANGED",
            family: "fact",
            room: "workspace.topic.details"
        });

        expect(diagnostics.route).toMatchObject({
            routeFound: true,
            routeType: "fan-out",
            routeMatchCount: 3,
            publisherCount: 1
        });
        expect(diagnostics.routeSummary).toMatchObject({
            routeFound: true,
            routeType: "fan-out",
            recipientCount: 2,
            publisher: {
                pluginId: "TopicPublisher",
                instanceId: "topicPublisher"
            },
            deliveryRouteCount: 2,
            subscriberCount: 2,
            deliveryScopes: ["branch", "global"],
            deliveryRoomKeys: ["workspace.topic", "__unscoped__"]
        });
    });

    it("summarizes missing owner routes without mutating causality state", () => {
        let bus = new Bus({
            causalityPolicy: {
                maxRepeatedSignaturePerCorrelation: 1
            }
        });
        let message = {
            name: "PING",
            family: "command",
            room: "workspace.loop",
            meta: {
                messageId: "msg-1",
                correlationId: "corr-1",
                source: {
                    pluginId: "SourceTool",
                    instanceId: "sourceTool"
                },
                target: {
                    pluginId: "TargetTool",
                    instanceId: "targetTool"
                }
            }
        };

        let diagnostics = bus.getMessageDiagnostics(message);

        expect(diagnostics).toMatchObject({
            routeSummary: {
                name: "PING",
                family: "command",
                room: "workspace.loop",
                policy: "owner",
                routeFound: false,
                routeType: null,
                allowFallback: false,
                fallbackUsed: false,
                attemptCount: 1,
                recipientCount: 0,
                deliveryRouteCount: 0,
                subscriberCount: 0,
                deliveryScopes: [],
                deliveryRoomKeys: [],
                selected: null
            },
            causalityPolicy: {
                currentCount: 0,
                nextCount: 1,
                ok: true
            }
        });
        expect(bus.getCausalityPolicyDiagnostics()).toMatchObject({
            summary: {
                correlationCount: 0,
                signatureCount: 0,
                messageCount: 0
            }
        });
    });

    it("creates a stable empty summary for absent route diagnostics", () => {
        expect(createBusRouteDiagnosticSummary(null)).toEqual({
            name: null,
            family: null,
            room: null,
            policy: null,
            routeFound: false,
            routeType: null,
            allowFallback: false,
            fallbackUsed: false,
            familyFallbackUsed: false,
            roomFallbackUsed: false,
            attemptCount: 0,
            recipientCount: 0,
            owner: null,
            publisher: null,
            deliveryRouteCount: 0,
            subscriberCount: 0,
            deliveryScopes: [],
            deliveryRoomKeys: [],
            ownerRouting: null,
            selected: null
        });
    });

});
