import {
    resolveBusMessageFamily,
    resolveBusMessageName,
    resolveBusMessageRoom
} from "./BusMessageDescriptor";
import {resolveSubscribedTransportHandlers} from "./TransportHandlerContract";
import {resolveRoomRouteKeys, UNSCOPED_ROUTE_KEY} from "./RoomPath";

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
                : null
        };
    }

    if (input != null && typeof input === "object") {
        return {
            name: resolveBusMessageName(input),
            family: resolveBusMessageFamily(input),
            room: resolveBusMessageRoom(input)
        };
    }

    return {
        name: null,
        family: null,
        room: null
    };
}

function resolveFamilyKey(family = null) {
    return family == null ? UNCLASSIFIED_FAMILY_KEY : family;
}

function resolveRoomKey(room = null) {
    return room == null ? UNSCOPED_ROUTE_KEY : room;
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

export default class MessageSubscriptionHub {

    constructor() {
        this.subscribersByMessageName = new Map();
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

        let subscribersByRoom = subscribersByFamily.get(familyKey);
        let roomKey = resolveRoomKey(routeDescriptor.room);
        let subscribers = subscribersByRoom.get(roomKey);
        if (subscribers == null) {
            subscribers = [];
            subscribersByRoom.set(roomKey, subscribers);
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

    accept(message) {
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
            let subscribeHandlers = resolveSubscribedTransportHandlers(plugin);
            let handler = subscribeHandlers[routeDescriptor.name];
            if (typeof handler === "function") {
                handler.call(plugin, message);
            }
        }
    }

    appendSubscribersForRoute(target, subscribersByFamily, family = null, room = null) {
        let subscribersByRoom = subscribersByFamily.get(resolveFamilyKey(family));
        if (!(subscribersByRoom instanceof Map) || subscribersByRoom.size === 0) {
            return;
        }

        let roomKeys = resolveRoomRouteKeys(room, {
            includeUnscoped: true
        });
        for (let i = 0; i < roomKeys.length; i++) {
            appendSubscribers(target, subscribersByRoom.get(roomKeys[i]));
        }
    }

    removeSubscriberFromMessage(plugin, routeDescriptor) {
        let subscribersByFamily = this.subscribersByMessageName.get(routeDescriptor.name);
        if (!(subscribersByFamily instanceof Map) || subscribersByFamily.size === 0) {
            return;
        }

        let familyKey = resolveFamilyKey(routeDescriptor.family);
        let subscribersByRoom = subscribersByFamily.get(familyKey);
        if (!(subscribersByRoom instanceof Map) || subscribersByRoom.size === 0) {
            return;
        }

        let roomKey = resolveRoomKey(routeDescriptor.room);
        let subscribers = subscribersByRoom.get(roomKey);
        if (!Array.isArray(subscribers) || subscribers.length === 0) {
            return;
        }

        let idx = subscribers.indexOf(plugin);
        if (idx !== -1) {
            subscribers.splice(idx, 1);
        }

        if (subscribers.length === 0) {
            subscribersByRoom.delete(roomKey);
        }

        if (subscribersByRoom.size === 0) {
            subscribersByFamily.delete(familyKey);
        }

        if (subscribersByFamily.size === 0) {
            this.subscribersByMessageName.delete(routeDescriptor.name);
        }
    }
}
