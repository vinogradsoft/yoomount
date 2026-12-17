import {describe, expect, it} from "vitest";
import {createRoutingHealthDiagnostics} from "../../src/bootstrap/RuntimeRoutingHealth.js";
import BusRouter from "../../src/bus/BusRouter.js";

describe("RuntimeRoutingHealth", () => {

    it("keeps shared owner routes healthy through registration and removal", () => {
        let router = new BusRouter();
        let createOwner = (instanceId) => ({
            getPluginId: () => "Editor",
            getInstanceId: () => instanceId,
            getTransportMessageDescriptors: () => ({
                accept: {SAVE: {family: "command", room: "workspace.editor"}},
                publish: {},
                subscribe: {}
            }),
            getTransportHandlers: () => ({accept: {SAVE() {}}})
        });
        let first = createOwner("editorFirst");
        let second = createOwner("editorSecond");
        router.registerPlugin(first);
        router.registerPlugin(second);

        let sharedRoutes = router.getRouteTableDiagnostics();
        expect(sharedRoutes.routes[0]).toMatchObject({
            ownerCount: 2,
            owners: [
                {pluginId: "Editor", instanceId: "editorFirst"},
                {pluginId: "Editor", instanceId: "editorSecond"}
            ]
        });
        expect(createRoutingHealthDiagnostics(sharedRoutes)).toMatchObject({healthy: true, issues: []});

        router.unregisterPlugin(first);
        expect(createRoutingHealthDiagnostics(router.getRouteTableDiagnostics())).toMatchObject({
            healthy: true,
            issues: []
        });
        router.unregisterPlugin(second);
        expect(router.getRouteTableDiagnostics().routes).toEqual([]);
    });

    it("reports an invalid owner among otherwise valid shared owners", () => {
        let health = createRoutingHealthDiagnostics({routes: [{
            name: "SAVE",
            routeType: "owner",
            ownerCount: 2,
            owners: [
                {pluginId: "Editor", instanceId: "editorFirst"},
                {pluginId: "Editor", instanceId: null}
            ]
        }]});

        expect(health.healthy).toBe(false);
        expect(health.issues).toHaveLength(1);
        expect(health.issues[0]).toMatchObject({
            code: "route-owner-missing-runtime-identity",
            details: {name: "SAVE", ownerIndex: 1, pluginId: "Editor", instanceId: null}
        });
    });

    it("rejects an owner hub with no owners", () => {
        expect(createRoutingHealthDiagnostics({routes: [{
            name: "SAVE",
            routeType: "owner",
            ownerCount: 0,
            owners: []
        }]})).toMatchObject({
            healthy: false,
            issues: [{code: "route-owner-missing-runtime-identity"}]
        });
    });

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
