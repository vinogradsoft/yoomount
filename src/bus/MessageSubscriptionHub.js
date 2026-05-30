import {
    resolveBusMessageFamily,
    resolveBusMessageName,
    resolveBusMessageRoom
} from "./BusMessageDescriptor";
import {resolveSubscribedTransportHandlers} from "./TransportHandlerContract";
import {resolveRoomRouteKeys, UNSCOPED_ROUTE_KEY} from "./RoomPath";
import {resolveTransportMessageScope, TRANSPORT_MESSAGE_SCOPES} from "./TransportMessageDescriptor";
import {resolvePluginId} from "./PluginIdentity";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";

const UNCLASSIFIED_FAMILY_KEY = "__unclassified__";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveRouteDescriptor(input = null, descriptor = null) {
    if (typeof input === "string") {
        return {
            name: resolveString(input),
            family: descriptor != null && typeof descriptor === "object"
                ? resolveString(descriptor.family)
                : null,
            room: descriptor != null && typeof descriptor === "object"
                ? resolveString(descriptor.room)
                : null,
            scope: resolveTransportMessageScope(descriptor) || TRANSPORT_MESSAGE_SCOPES.EXACT
        };
    }

    if (input != null && typeof input === "object") {
        return {
            name: resolveBusMessageName(input),
            family: resolveBusMessageFamily(input),
            room: resolveBusMessageRoom(input),
            scope: resolveTransportMessageScope(input) || TRANSPORT_MESSAGE_SCOPES.EXACT
        };
    }

    return {
        name: null,
        family: null,
        room: null,
        scope: TRANSPORT_MESSAGE_SCOPES.EXACT
    };
}

function resolveFamilyKey(family = null) {
    return family == null ? UNCLASSIFIED_FAMILY_KEY : family;
}

function resolveRoomKey(room = null) {
    return room == null ? UNSCOPED_ROUTE_KEY : room;
}

function resolveScopeKey(scope = null) {
    let normalized = resolveString(scope);
    if (normalized === TRANSPORT_MESSAGE_SCOPES.BRANCH || normalized === TRANSPORT_MESSAGE_SCOPES.GLOBAL) {
        return normalized;
    }
    return TRANSPORT_MESSAGE_SCOPES.EXACT;
}

function appendSubscribers(target, subscribers = null) {
    if (!Array.isArray(subscribers) || subscribers.length === 0) {
        return;
    }

    for (let i = 0; i < subscribers.length; i++) {
        if (target.indexOf(subscribers[i]) === -1) {
            target.push(subscribers[i]);
        }
    }
}

function resolveRoomFromKey(roomKey = null) {
    return roomKey === UNSCOPED_ROUTE_KEY ? null : roomKey;
}

function compareRouteDiagnostics(first, second) {
    let firstKey = [
        first.name || "",
        first.familyKey || "",
        first.scope || "",
        first.roomKey || ""
    ].join("\u0000");
    let secondKey = [
        second.name || "",
        second.familyKey || "",
        second.scope || "",
        second.roomKey || ""
    ].join("\u0000");
    return firstKey.localeCompare(secondKey);
}

function createSubscriberDiagnostics(plugin = null) {
    return {
        pluginId: resolvePluginId(plugin),
        instanceId: resolvePluginInstanceId(plugin)
    };
}

export default class MessageSubscriptionHub {

    constructor() {
        this.subscribersByMessageName = new Map();
        this.publishers = [];
    }

    setPublisher(plugin = null) {
        return this.addPublisher(plugin);
    }

    addPublisher(plugin = null) {
        if (plugin == null || this.publishers.indexOf(plugin) !== -1) {
            return false;
        }
        this.publishers.push(plugin);
        return true;
    }

    removePublisher(plugin = null) {
        let index = this.publishers.indexOf(plugin);
        if (index === -1) {
            return false;
        }
        this.publishers.splice(index, 1);
        return true;
    }

    getPublisherCount() {
        return this.publishers.length;
    }

    getPublisher() {
        return this.publishers.length > 0 ? this.publishers[0] : null;
    }

    getPublisherDiagnostics() {
        return createSubscriberDiagnostics(this.getPublisher());
    }

    getPublisherDiagnosticsList() {
        return this.publishers.map((publisher) => createSubscriberDiagnostics(publisher));
    }

    subscribe(plugin, input, descriptor = null) {
        let routeDescriptor = resolveRouteDescriptor(input, descriptor);
        let subscribersByFamily = this.subscribersByMessageName.get(routeDescriptor.name);
        if (subscribersByFamily == null) {
            subscribersByFamily = new Map();
            this.subscribersByMessageName.set(routeDescriptor.name, subscribersByFamily);
        }

        let familyKey = resolveFamilyKey(routeDescriptor.family);
        if (!subscribersByFamily.has(familyKey)) {
            subscribersByFamily.set(familyKey, new Map());
        }

        let subscribersByScope = subscribersByFamily.get(familyKey);
        let scopeKey = resolveScopeKey(routeDescriptor.scope);
        let scopedSubscribers = subscribersByScope.get(scopeKey);
        if (scopedSubscribers == null) {
            scopedSubscribers = new Map();
            subscribersByScope.set(scopeKey, scopedSubscribers);
        }

        let roomKey = scopeKey === TRANSPORT_MESSAGE_SCOPES.GLOBAL
            ? UNSCOPED_ROUTE_KEY
            : resolveRoomKey(routeDescriptor.room);
        let subscribers = scopedSubscribers.get(roomKey);
        if (subscribers == null) {
            subscribers = [];
            scopedSubscribers.set(roomKey, subscribers);
        }

        if (subscribers.indexOf(plugin) === -1) {
            subscribers.push(plugin);
        }
    }

    unsubscribe(plugin, input, descriptor = null) {
        this.removeSubscriberFromMessage(plugin, resolveRouteDescriptor(input, descriptor));
    }

    clear() {
        this.subscribersByMessageName.clear();
    }

    accept(message, deliveredSubscribers = null) {
        let routeDescriptor = resolveRouteDescriptor(message);
        let subscribersByFamily = this.subscribersByMessageName.get(routeDescriptor.name);
        if (!(subscribersByFamily instanceof Map) || subscribersByFamily.size === 0) {
            return;
        }

        let subscribers = [];
        this.appendSubscribersForRoute(
            subscribers,
            subscribersByFamily,
            routeDescriptor.family,
            routeDescriptor.room
        );

        if (routeDescriptor.family != null) {
            this.appendSubscribersForRoute(
                subscribers,
                subscribersByFamily,
                null,
                routeDescriptor.room
            );
        }

        if (subscribers.length === 0) {
            return;
        }

        for (let i = 0; i < subscribers.length; i++) {
            let plugin = subscribers[i];
            if (deliveredSubscribers instanceof Set) {
                if (deliveredSubscribers.has(plugin)) {
                    continue;
                }
                deliveredSubscribers.add(plugin);
            }
            let subscribeHandlers = resolveSubscribedTransportHandlers(plugin);
            let handler = subscribeHandlers[routeDescriptor.name];
            if (typeof handler === "function") {
                handler.call(plugin, message);
            }
        }
    }

    appendSubscribersForRoute(target, subscribersByFamily, family = null, room = null) {
        let routeEntries = this.collectSubscriberRouteEntries(subscribersByFamily, family, room);
        for (let i = 0; i < routeEntries.length; i++) {
            appendSubscribers(target, routeEntries[i].subscribers);
        }
    }

    collectSubscriberRouteEntries(subscribersByFamily, family = null, room = null) {
        let subscribersByScope = subscribersByFamily.get(resolveFamilyKey(family));
        if (!(subscribersByScope instanceof Map) || subscribersByScope.size === 0) {
            return [];
        }

        let routeEntries = [];
        let exactSubscribers = subscribersByScope.get(TRANSPORT_MESSAGE_SCOPES.EXACT);
        if (exactSubscribers instanceof Map) {
            this.appendSubscriberRouteEntry(
                routeEntries,
                family,
                TRANSPORT_MESSAGE_SCOPES.EXACT,
                resolveRoomKey(room),
                exactSubscribers.get(resolveRoomKey(room))
            );
        }

        let branchSubscribers = subscribersByScope.get(TRANSPORT_MESSAGE_SCOPES.BRANCH);
        let roomKeys = resolveRoomRouteKeys(room);
        for (let i = 0; i < roomKeys.length; i++) {
            this.appendSubscriberRouteEntry(
                routeEntries,
                family,
                TRANSPORT_MESSAGE_SCOPES.BRANCH,
                roomKeys[i],
                branchSubscribers instanceof Map ? branchSubscribers.get(roomKeys[i]) : null
            );
        }

        let globalSubscribers = subscribersByScope.get(TRANSPORT_MESSAGE_SCOPES.GLOBAL);
        if (globalSubscribers instanceof Map) {
            this.appendSubscriberRouteEntry(
                routeEntries,
                family,
                TRANSPORT_MESSAGE_SCOPES.GLOBAL,
                UNSCOPED_ROUTE_KEY,
                globalSubscribers.get(UNSCOPED_ROUTE_KEY)
            );
        }

        return routeEntries;
    }

    appendSubscriberRouteEntry(target, family, scope, roomKey, subscribers = null) {
        if (!Array.isArray(subscribers) || subscribers.length === 0) {
            return;
        }

        target.push({
            family: family,
            familyKey: resolveFamilyKey(family),
            scope: scope,
            room: resolveRoomFromKey(roomKey),
            roomKey: roomKey,
            subscribers: subscribers
        });
    }

    getDeliveryDiagnostics(message) {
        let routeDescriptor = resolveRouteDescriptor(message);
        let subscribersByFamily = this.subscribersByMessageName.get(routeDescriptor.name);
        let routes = [];
        let subscribers = [];

        if (subscribersByFamily instanceof Map && subscribersByFamily.size > 0) {
            this.appendDeliveryDiagnosticsForFamily(
                routes,
                subscribers,
                subscribersByFamily,
                routeDescriptor.family,
                routeDescriptor.room,
                false
            );

            if (routeDescriptor.family != null) {
                this.appendDeliveryDiagnosticsForFamily(
                    routes,
                    subscribers,
                    subscribersByFamily,
                    null,
                    routeDescriptor.room,
                    true
                );
            }
        }

        return {
            name: routeDescriptor.name,
            family: routeDescriptor.family,
            room: routeDescriptor.room,
            routeCount: routes.length,
            subscriberCount: subscribers.length,
            routes: routes
        };
    }

    appendDeliveryDiagnosticsForFamily(
        targetRoutes,
        targetSubscribers,
        subscribersByFamily,
        family,
        room,
        familyFallback
    ) {
        let routeEntries = this.collectSubscriberRouteEntries(subscribersByFamily, family, room);
        for (let i = 0; i < routeEntries.length; i++) {
            let entry = routeEntries[i];
            appendSubscribers(targetSubscribers, entry.subscribers);
            targetRoutes.push({
                family: entry.family,
                familyKey: entry.familyKey,
                scope: entry.scope,
                room: entry.room,
                roomKey: entry.roomKey,
                familyFallback: familyFallback === true,
                subscriberCount: entry.subscribers.length,
                subscribers: entry.subscribers.map((plugin) => createSubscriberDiagnostics(plugin))
            });
        }
    }

    getSubscriptionDiagnostics(messageName = null) {
        let names = typeof messageName === "string" && messageName.length > 0
            ? [messageName]
            : Array.from(this.subscribersByMessageName.keys());
        let routes = [];
        let subscribers = [];

        for (let i = 0; i < names.length; i++) {
            this.appendSubscriptionDiagnosticsForMessage(routes, subscribers, names[i]);
        }

        routes.sort(compareRouteDiagnostics);

        return {
            messageCount: names.length,
            routeCount: routes.length,
            subscriberCount: subscribers.length,
            routes: routes
        };
    }

    appendSubscriptionDiagnosticsForMessage(targetRoutes, targetSubscribers, messageName) {
        let subscribersByFamily = this.subscribersByMessageName.get(messageName);
        if (!(subscribersByFamily instanceof Map) || subscribersByFamily.size === 0) {
            return;
        }

        for (let [familyKey, subscribersByScope] of subscribersByFamily.entries()) {
            if (!(subscribersByScope instanceof Map) || subscribersByScope.size === 0) {
                continue;
            }

            for (let [scope, subscribersByRoom] of subscribersByScope.entries()) {
                if (!(subscribersByRoom instanceof Map) || subscribersByRoom.size === 0) {
                    continue;
                }

                for (let [roomKey, routeSubscribers] of subscribersByRoom.entries()) {
                    this.appendSubscriptionRouteDiagnostic(
                        targetRoutes,
                        targetSubscribers,
                        messageName,
                        familyKey,
                        scope,
                        roomKey,
                        routeSubscribers
                    );
                }
            }
        }
    }

    appendSubscriptionRouteDiagnostic(
        targetRoutes,
        targetSubscribers,
        messageName,
        familyKey,
        scope,
        roomKey,
        subscribers = null
    ) {
        if (!Array.isArray(subscribers) || subscribers.length === 0) {
            return;
        }

        appendSubscribers(targetSubscribers, subscribers);
        targetRoutes.push({
            name: messageName,
            family: familyKey === UNCLASSIFIED_FAMILY_KEY ? null : familyKey,
            familyKey: familyKey,
            scope: scope,
            room: resolveRoomFromKey(roomKey),
            roomKey: roomKey,
            subscriberCount: subscribers.length,
            subscribers: subscribers.map((plugin) => createSubscriberDiagnostics(plugin))
        });
    }

    removeSubscriberFromMessage(plugin, routeDescriptor) {
        let subscribersByFamily = this.subscribersByMessageName.get(routeDescriptor.name);
        if (!(subscribersByFamily instanceof Map) || subscribersByFamily.size === 0) {
            return;
        }

        let familyKey = resolveFamilyKey(routeDescriptor.family);
        let subscribersByScope = subscribersByFamily.get(familyKey);
        if (!(subscribersByScope instanceof Map) || subscribersByScope.size === 0) {
            return;
        }

        let scopeKey = resolveScopeKey(routeDescriptor.scope);
        let scopedSubscribers = subscribersByScope.get(scopeKey);
        if (!(scopedSubscribers instanceof Map) || scopedSubscribers.size === 0) {
            return;
        }

        let roomKey = scopeKey === TRANSPORT_MESSAGE_SCOPES.GLOBAL
            ? UNSCOPED_ROUTE_KEY
            : resolveRoomKey(routeDescriptor.room);
        let subscribers = scopedSubscribers.get(roomKey);
        if (!Array.isArray(subscribers) || subscribers.length === 0) {
            return;
        }

        let idx = subscribers.indexOf(plugin);
        if (idx !== -1) {
            subscribers.splice(idx, 1);
        }

        if (subscribers.length === 0) {
            scopedSubscribers.delete(roomKey);
        }

        if (scopedSubscribers.size === 0) {
            subscribersByScope.delete(scopeKey);
        }

        if (subscribersByScope.size === 0) {
            subscribersByFamily.delete(familyKey);
        }

        if (subscribersByFamily.size === 0) {
            this.subscribersByMessageName.delete(routeDescriptor.name);
        }
    }
}
