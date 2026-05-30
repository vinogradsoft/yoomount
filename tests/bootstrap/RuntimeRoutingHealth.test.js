import {describe, expect, it} from "vitest";
import {createRoutingHealthDiagnostics} from "../../src/bootstrap/RuntimeRoutingHealth.js";

describe("RuntimeRoutingHealth", () => {

    it("keeps route coverage counters in the routing health summary", () => {
        let routeTable = {
            routeCount: 2,
            roomCount: 2,
            ownerRouteCount: 1,
            fanOutRouteCount: 1,
            unknownRouteCount: 0,
            unscopedRouteCount: 1,
            subscriptionRouteCount: 1,
            subscriptionSubscriberCount: 2,
            unscopedSubscriptionRouteCount: 1,
            unscopedSubscriptionSubscriberCount: 2,
            globalSubscriptionRouteCount: 1,
            globalSubscriptionSubscriberCount: 2,
            routes: [{
                name: "OPEN_CONTEXT",
                family: "command",
                familyKey: "command",
                room: "workspace.editor",
                roomKey: "workspace.editor",
                routeType: "owner",
                owner: {
                    pluginId: "WorkspaceHost",
                    instanceId: "workspaceHost"
                }
            }, {
                name: "TOPIC_CHANGED",
                family: "event",
                familyKey: "event",
                room: null,
                roomKey: "__unscoped__",
                routeType: "fan-out",
                publisher: {
                    pluginId: "TopicPublisher",
                    instanceId: "topicPublisher"
                },
                subscriberCount: 2,
                subscriptions: [{
                    scope: "global",
                    room: null,
                    roomKey: "__unscoped__",
                    subscriberCount: 2,
                    subscribers: [{
                        pluginId: "TopicSubscriber",
                        instanceId: "topicSubscriber"
                    }, {
                        pluginId: "AuditSubscriber",
                        instanceId: "auditSubscriber"
                    }]
                }]
            }]
        };

        expect(createRoutingHealthDiagnostics(routeTable)).toMatchObject({
            healthy: true,
            summary: {
                routeCount: 2,
                routeRoomCount: 2,
                ownerRouteCount: 1,
                fanOutRouteCount: 1,
                unknownRouteCount: 0,
                unscopedRouteCount: 1,
                subscriptionRouteCount: 1,
                subscriptionSubscriberCount: 2,
                unscopedSubscriptionRouteCount: 1,
                unscopedSubscriptionSubscriberCount: 2,
                globalSubscriptionRouteCount: 1,
                globalSubscriptionSubscriberCount: 2,
                issues: 0,
                errors: 0,
                warnings: 0
            },
            issues: []
        });
    });

    it("allows subscriber-only fan-out routes while a publisher is still lazy", () => {
        let routeTable = {
            routeCount: 1,
            roomCount: 1,
            ownerRouteCount: 0,
            fanOutRouteCount: 1,
            unknownRouteCount: 0,
            unscopedRouteCount: 0,
            subscriptionRouteCount: 1,
            subscriptionSubscriberCount: 1,
            unscopedSubscriptionRouteCount: 0,
            unscopedSubscriptionSubscriberCount: 0,
            globalSubscriptionRouteCount: 0,
            globalSubscriptionSubscriberCount: 0,
            routes: [{
                name: "TOPIC_CHANGED",
                family: "fact",
                familyKey: "fact",
                room: "workspace.topic",
                roomKey: "workspace.topic",
                routeType: "fan-out",
                publisher: {
                    pluginId: null,
                    instanceId: null
                },
                publisherCount: 0,
                subscriberCount: 1,
                subscriptions: [{
                    scope: "branch",
                    room: "workspace.topic",
                    roomKey: "workspace.topic",
                    subscriberCount: 1,
                    subscribers: [{
                        pluginId: "TopicObserver",
                        instanceId: "topicObserver"
                    }]
                }]
            }]
        };

        expect(createRoutingHealthDiagnostics(routeTable)).toMatchObject({
            healthy: true,
            summary: {
                issues: 0,
                errors: 0,
                warnings: 0
            },
            issues: []
        });
    });
});
