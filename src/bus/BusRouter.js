import MessageHandlerBinding from "./MessageHandlerBinding";
import MessageOwnerRouteHub, {
    createOwnerRouteTarget,
    createOwnerRouteTargetKey,
    doesOwnerRouteTargetMatch,
    resolveBusMessageRuntimeTarget
} from "./MessageOwnerRouteHub";
import MessageSubscriptionHub from "./MessageSubscriptionHub";
import {
    resolveAcceptedMessageDescriptors,
    resolvePublishedMessageDescriptors,
    resolvePluginDefinitionDescriptor,
    resolveSubscribedMessageDescriptors
} from "./PluginDefinitionDescriptor";
import PluginTransportSender, {resolvePluginTransportSource} from "./PluginTransportSender";
import {
    normalizeTransportMessageDescriptors,
    resolveTransportMessageFamily,
    resolveTransportMessageRoom,
    resolveTransportMessageScope,
    TRANSPORT_MESSAGE_SCOPES
} from "./TransportMessageDescriptor";
import {
    resolveBusMessageFamily,
    resolveBusMessageName,
    resolveBusMessageRoom
} from "./BusMessageDescriptor";
import {
    isFanOutMessage,
    isOwnerRoutedMessage,
    resolveMessageRoutingPolicy
} from "./MessageRoutingPolicy";
import {
    assertAcceptedTransportHandler,
    assertSubscribedTransportHandler
} from "./TransportHandlerContract";
import {resolveRoomRouteKeys, UNSCOPED_ROUTE_KEY} from "./RoomPath";
import {resolvePluginId} from "./PluginIdentity";
import {resolvePluginInstanceId} from "./PluginInstanceIdentity";

const UNCLASSIFIED_FAMILY_KEY = "__unclassified__";

export const BUS_ROUTE_TYPES = Object.freeze({
    OWNER: "owner",
    FAN_OUT: "fan-out",
    UNKNOWN: "unknown"
});

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveFamilyKey(family = null) {
    return family == null ? UNCLASSIFIED_FAMILY_KEY : family;
}

function resolveRouteKey(room = null) {
    return room == null ? UNSCOPED_ROUTE_KEY : room;
}

function resolveFamilyFromRouteKey(familyKey = null) {
    return familyKey === UNCLASSIFIED_FAMILY_KEY ? null : familyKey;
}

function resolveRoomFromRouteKey(roomKey = null) {
    return roomKey === UNSCOPED_ROUTE_KEY ? null : roomKey;
}

function resolveRouteType(route = null) {
    if (route instanceof MessageHandlerBinding) {
        return BUS_ROUTE_TYPES.OWNER;
    }
    if (route instanceof MessageOwnerRouteHub) {
        return BUS_ROUTE_TYPES.OWNER;
    }
    if (route instanceof MessageSubscriptionHub) {
        return BUS_ROUTE_TYPES.FAN_OUT;
    }
    return route != null ? BUS_ROUTE_TYPES.UNKNOWN : null;
}

function compareRouteTableDiagnostics(first, second) {
    let firstKey = [
        first.name || "",
        first.familyKey || "",
        first.roomKey || "",
        first.routeType || ""
    ].join("\u0000");
    let secondKey = [
        second.name || "",
        second.familyKey || "",
        second.roomKey || "",
        second.routeType || ""
    ].join("\u0000");
    return firstKey.localeCompare(secondKey);
}

function compareRouteRoomDiagnostics(first, second) {
    return (first.roomKey || "").localeCompare(second.roomKey || "");
}

function createRouteRoomSummary(roomKey) {
    return {
        room: resolveRoomFromRouteKey(roomKey),
        roomKey: roomKey,
        routeCount: 0,
        ownerRouteCount: 0,
        fanOutRouteCount: 0,
        unknownRouteCount: 0,
        subscriptionRouteCount: 0,
        subscriberCount: 0
    };
}

function resolveCount(value) {
    return Number.isInteger(value) && value >= 0 ? value : 0;
}

function findRoomSummary(roomSummaries, roomKey) {
    if (!Array.isArray(roomSummaries)) {
        return null;
    }

    for (let i = 0; i < roomSummaries.length; i++) {
        if (roomSummaries[i] != null && roomSummaries[i].roomKey === roomKey) {
            return roomSummaries[i];
        }
    }

    return null;
}

function cloneRuntimeIdentity(identity = null) {
    if (identity == null || typeof identity !== "object") {
        return null;
    }

    return {
        pluginId: Object.prototype.hasOwnProperty.call(identity, "pluginId") ? identity.pluginId : null,
        instanceId: Object.prototype.hasOwnProperty.call(identity, "instanceId") ? identity.instanceId : null
    };
}

function cloneRuntimeIdentityList(identities = null) {
    return Array.isArray(identities)
        ? identities.map((identity) => cloneRuntimeIdentity(identity))
        : [];
}

export default class BusRouter {

    constructor() {
        this.messageRoutes = new Map();
        this.sender = null;
        this.pluginRuntimeCoordinator = null;
        this.pluginDefinitionRegistry = null;
    }

    setSender(sender) {
        this.sender = sender;
    }

    dispose() {
        this.messageRoutes.clear();
        this.sender = null;
    }

    setPluginRuntimeCoordinator(pluginRuntimeCoordinator) {
        this.pluginRuntimeCoordinator = pluginRuntimeCoordinator;
    }

    setPluginDefinitionRegistry(pluginDefinitionRegistry) {
        this.pluginDefinitionRegistry = pluginDefinitionRegistry;
    }

    registerPlugin(plugin) {
        this.attachPluginSender(plugin);
        this.registerAcceptedMessages(plugin);
        this.attachPublishedMessages(plugin);
    }

    unregisterPlugin(plugin) {
        this.unregisterAcceptedMessages(plugin);
        this.detachPublishedMessages(plugin, true);
    }

    replacePlugin(currentPlugin, nextPlugin) {
        let publicationHub = this.detachPublishedMessages(currentPlugin, false);
        this.unregisterAcceptedMessages(currentPlugin);
        this.attachPluginSender(nextPlugin);
        this.registerAcceptedMessages(nextPlugin);
        this.attachPublishedMessages(nextPlugin, publicationHub);
    }

    subscribeDeclaredMessages(plugin) {
        let routeDescriptors = this.resolveSubscribedRouteDescriptors(plugin);
        for (let i = 0; i < routeDescriptors.length; i++) {
            assertSubscribedTransportHandler(plugin, routeDescriptors[i].name);
        }
        for (let i = 0; i < routeDescriptors.length; i++) {
            this.subscribeMessage(plugin, routeDescriptors[i].name, routeDescriptors[i]);
        }
    }

    subscribeMessage(plugin, messageName, descriptor = null) {
        assertSubscribedTransportHandler(plugin, messageName);
        let routeDescriptor = this.createRouteDescriptor(messageName, descriptor);
        this.requireSubscriptionHub(messageName, routeDescriptor, {
            createIfMissing: true
        }).subscribe(
            plugin,
            routeDescriptor
        );
    }

    unsubscribeMessage(plugin, messageName, descriptor = null) {
        let routeDescriptor = this.createRouteDescriptor(messageName, descriptor);
        let match = this.resolveSubscriptionHubMatch(messageName, routeDescriptor);
        if (!(match.route instanceof MessageSubscriptionHub)) {
            throw new Error("Message " + messageName + " does not support subscribers");
        }
        match.route.unsubscribe(
            plugin,
            routeDescriptor
        );
        this.pruneEmptySubscriptionHub(messageName, match);
    }

    dispatch(message) {
        let descriptor = this.createDispatchRouteDescriptor(message);
        if (!isOwnerRoutedMessage(descriptor)) {
            let matches = this.resolveFanOutRouteMatches(
                descriptor.name,
                descriptor.family,
                descriptor.room,
                descriptor.allowFallback
            );
            if (matches.length > 0) {
                return this.acceptFanOutRouteMatches(matches, message);
            }
        }
        return this.assertRoute(message).accept(message);
    }

    assertRoute(message) {
        let descriptor = this.createDispatchRouteDescriptor(message);
        let match = this.resolveRouteMatch(
            descriptor.name,
            descriptor.family,
            descriptor.room,
            descriptor.allowFallback
        );
        let route = this.resolveMatchedRoute(match.route, message, descriptor);

        if (route == null) {
            throw new Error(this.createUnregisteredMessageError(descriptor.name, descriptor.family, descriptor.room));
        }

        return route;
    }

    shouldAllowRouteFallback(descriptor = null) {
        return !isOwnerRoutedMessage(descriptor);
    }

    attachPluginSender(plugin) {
        if (plugin != null && typeof plugin.setSender === "function") {
            plugin.setSender(this.createPluginSender(plugin));
        }
    }

    createPluginSender(plugin) {
        let definition = this.resolvePluginDefinition(plugin);
        let publishDescriptors = definition != null
            ? resolvePublishedMessageDescriptors(definition)
            : normalizeTransportMessageDescriptors(this.resolvePublishedMessageMap(plugin));
        let source = resolvePluginTransportSource(plugin);

        if (Object.getOwnPropertyNames(publishDescriptors).length === 0 && source == null) {
            return this.sender;
        }

        return new PluginTransportSender(this.sender, publishDescriptors, {
            source: source
        });
    }

    registerAcceptedMessages(plugin) {
        let routeDescriptors = this.resolveAcceptedRouteDescriptors(plugin);
        let handlerBinding = new MessageHandlerBinding(plugin, this.pluginRuntimeCoordinator);

        for (let i = 0; i < routeDescriptors.length; i++) {
            let descriptor = routeDescriptors[i];
            this.assertAcceptRoutingPolicy(descriptor);
            assertAcceptedTransportHandler(plugin, descriptor.name);
            this.assertOwnerRouteAvailable(plugin, descriptor.name, descriptor.family, descriptor.room);
        }

        for (let i = 0; i < routeDescriptors.length; i++) {
            let descriptor = routeDescriptors[i];
            this.addOwnerRoute(descriptor.name, descriptor.family, descriptor.room, handlerBinding);
        }
    }

    unregisterAcceptedMessages(plugin) {
        let routeDescriptors = this.resolveAcceptedRouteDescriptors(plugin);
        for (let i = 0; i < routeDescriptors.length; i++) {
            let descriptor = routeDescriptors[i];
            this.removeOwnerRoute(plugin, descriptor.name, descriptor.family, descriptor.room);
        }
    }

    attachPublishedMessages(plugin, publicationHub = null) {
        let routeDescriptors = this.resolvePublishedRouteDescriptors(plugin);
        if (routeDescriptors.length === 0) {
            return;
        }

        for (let i = 0; i < routeDescriptors.length; i++) {
            let descriptor = routeDescriptors[i];
            if (isOwnerRoutedMessage(descriptor)) {
                continue;
            }

            let route = this.resolveExactRoute(descriptor.name, descriptor.family, descriptor.room);
            this.assertPublishRoutingPolicy(descriptor);

            if (route != null && !(route instanceof MessageSubscriptionHub)) {
                this.assertRouteVacant(descriptor.name, descriptor.family, descriptor.room);
            }

            let hub = route instanceof MessageSubscriptionHub
                ? route
                : publicationHub instanceof MessageSubscriptionHub
                    ? publicationHub
                    : new MessageSubscriptionHub();
            hub.addPublisher(plugin);
            this.setRoute(descriptor.name, descriptor.family, descriptor.room, hub);
        }
    }

    detachPublishedMessages(plugin, clearSubscribers) {
        let routeDescriptors = this.resolvePublishedRouteDescriptors(plugin);
        if (routeDescriptors.length === 0) {
            return null;
        }

        let publicationHub = null;
        let retainedRoute = false;
        for (let i = 0; i < routeDescriptors.length; i++) {
            let descriptor = routeDescriptors[i];
            if (isOwnerRoutedMessage(descriptor)) {
                continue;
            }

            let route = this.resolveExactRoute(descriptor.name, descriptor.family, descriptor.room);
            if (publicationHub == null && route instanceof MessageSubscriptionHub) {
                publicationHub = route;
            }
            if (route instanceof MessageSubscriptionHub) {
                route.removePublisher(plugin);
                if (route.getPublisherCount() > 0) {
                    retainedRoute = true;
                    continue;
                }
                if (this.hasSubscriptionHubSubscribers(route, descriptor.name)) {
                    retainedRoute = true;
                    continue;
                }
            }
            this.deleteRoute(descriptor.name, descriptor.family, descriptor.room);
        }

        if (clearSubscribers && publicationHub != null && retainedRoute !== true) {
            publicationHub.clear();
        }

        return publicationHub;
    }

    resolveSubscriptionHubMatch(messageName, descriptor = null) {
        return this.resolveRouteMatch(
            messageName,
            resolveTransportMessageFamily(descriptor),
            resolveTransportMessageRoom(descriptor),
            true
        );
    }

    requireSubscriptionHub(messageName, descriptor = null, {createIfMissing = false} = {}) {
        this.assertSubscribeRoutingPolicy(this.createRouteDescriptor(messageName, descriptor));
        let match = this.resolveSubscriptionHubMatch(messageName, descriptor);
        if (match.route instanceof MessageSubscriptionHub) {
            return match.route;
        }
        if (match.route != null || createIfMissing !== true) {
            throw new Error("Message " + messageName + " does not support subscribers");
        }

        let hub = new MessageSubscriptionHub();
        this.setRoute(
            messageName,
            resolveTransportMessageFamily(descriptor),
            resolveTransportMessageRoom(descriptor),
            hub
        );
        return hub;
    }

    hasSubscriptionHubSubscribers(route, messageName = null) {
        let diagnostics = route instanceof MessageSubscriptionHub
        && typeof route.getSubscriptionDiagnostics === "function"
            ? route.getSubscriptionDiagnostics(messageName)
            : null;
        return diagnostics != null && diagnostics.subscriberCount > 0;
    }

    pruneEmptySubscriptionHub(messageName, match = null) {
        let route = match != null ? match.route : null;
        if (!(route instanceof MessageSubscriptionHub)) {
            return false;
        }
        if (route.getPublisherCount() > 0 || this.hasSubscriptionHubSubscribers(route, messageName)) {
            return false;
        }

        let selected = match != null ? match.selected : null;
        this.deleteRoute(
            messageName,
            selected != null ? selected.family : null,
            selected != null ? selected.room : null
        );
        return true;
    }

    resolveFanOutRouteMatches(messageName, family = null, room = null, allowFallback = true) {
        return this.resolveFanOutRouteMatchResult(messageName, family, room, allowFallback).matches;
    }

    resolveFanOutRouteMatchResult(messageName, family = null, room = null, allowFallback = true) {
        let result = this.resolveRouteMatches(messageName, family, room, allowFallback, {
            collectAll: true
        });
        let matches = [];
        let routes = [];
        for (let i = 0; i < result.matches.length; i++) {
            let match = result.matches[i];
            if (match.route instanceof MessageSubscriptionHub && routes.indexOf(match.route) === -1) {
                routes.push(match.route);
                matches.push(match);
            }
        }
        return {
            matches: matches,
            attempts: result.attempts
        };
    }

    acceptFanOutRouteMatches(matches = [], message = null) {
        let deliveredSubscribers = new Set();
        for (let i = 0; i < matches.length; i++) {
            let route = matches[i] != null ? matches[i].route : null;
            if (route instanceof MessageSubscriptionHub) {
                route.accept(message, deliveredSubscribers);
            }
        }
    }

    getFamilyBucket(messageName, family = null, createIfMissing = false) {
        let name = resolveString(messageName);
        if (name == null) {
            return null;
        }

        if (!this.messageRoutes.has(name)) {
            if (!createIfMissing) {
                return null;
            }
            this.messageRoutes.set(name, new Map());
        }

        let families = this.messageRoutes.get(name);
        let familyKey = resolveFamilyKey(family);
        if (!families.has(familyKey) && createIfMissing) {
            families.set(familyKey, new Map());
        }

        return families.get(familyKey) || null;
    }

    setRoute(messageName, family, room, route) {
        let bucket = this.getFamilyBucket(messageName, family, true);
        bucket.set(resolveRouteKey(room), route);
    }

    addOwnerRoute(messageName, family, room, binding) {
        let route = this.resolveExactRoute(messageName, family, room);
        if (route == null) {
            this.setRoute(messageName, family, room, binding);
            return;
        }

        if (route instanceof MessageOwnerRouteHub) {
            route.add(binding);
            return;
        }

        if (route instanceof MessageHandlerBinding) {
            let hub = new MessageOwnerRouteHub(messageName);
            hub.add(route);
            hub.add(binding);
            this.setRoute(messageName, family, room, hub);
        }
    }

    removeOwnerRoute(plugin, messageName, family, room) {
        let route = this.resolveExactRoute(messageName, family, room);
        if (route instanceof MessageOwnerRouteHub) {
            route.removePlugin(plugin);
            if (route.getSize() === 0) {
                this.deleteRoute(messageName, family, room);
            } else if (route.getSize() === 1) {
                this.setRoute(messageName, family, room, route.getSingleBinding());
            }
            return;
        }

        if (route instanceof MessageHandlerBinding) {
            let routePlugin = typeof route.getPlugin === "function" ? route.getPlugin() : route.plugin;
            if (routePlugin === plugin) {
                this.deleteRoute(messageName, family, room);
            }
        }
    }

    deleteRoute(messageName, family, room) {
        let bucket = this.getFamilyBucket(messageName, family, false);
        if (!(bucket instanceof Map)) {
            return;
        }

        bucket.delete(resolveRouteKey(room));
        if (bucket.size === 0) {
            let families = this.messageRoutes.get(messageName);
            if (families instanceof Map) {
                families.delete(resolveFamilyKey(family));
            }
        }

        let families = this.messageRoutes.get(messageName);
        if (families instanceof Map && families.size === 0) {
            this.messageRoutes.delete(messageName);
        }
    }

    resolveExactRoute(messageName, family = null, room = null) {
        let bucket = this.getFamilyBucket(messageName, family, false);
        if (!(bucket instanceof Map)) {
            return null;
        }

        return bucket.get(resolveRouteKey(room)) || null;
    }

    resolveRoute(messageName, family = null, room = null, allowFallback = true) {
        return this.resolveRouteMatch(messageName, family, room, allowFallback).route;
    }

    resolveMatchedRoute(route = null, message = null, descriptor = null) {
        if (route instanceof MessageOwnerRouteHub) {
            return route.resolveBinding(message);
        }

        if (route instanceof MessageHandlerBinding && isOwnerRoutedMessage(descriptor)) {
            let diagnostics = this.createSingleOwnerRouteDiagnostics(route, message);
            if (diagnostics.targetResolved === true) {
                return route;
            }
            throw new Error(diagnostics.error);
        }

        return route;
    }

    createSingleOwnerRouteDiagnostics(route = null, message = null) {
        let plugin = route instanceof MessageHandlerBinding && typeof route.getPlugin === "function"
            ? route.getPlugin()
            : null;
        let ownerTarget = createOwnerRouteTarget(plugin);
        let requestedTarget = resolveBusMessageRuntimeTarget(message);
        let targetResolved = requestedTarget == null || doesOwnerRouteTargetMatch(ownerTarget, requestedTarget);
        return {
            ownerCount: route instanceof MessageHandlerBinding ? 1 : 0,
            target: requestedTarget,
            targetResolved: targetResolved,
            error: targetResolved ? null : this.createNoTargetOwnerRouteError(message),
            selectedOwner: targetResolved ? ownerTarget : null,
            owners: route instanceof MessageHandlerBinding ? [ownerTarget] : []
        };
    }

    getRouteDiagnostics(message) {
        let descriptor = this.createDispatchRouteDescriptor(message);
        if (!isOwnerRoutedMessage(descriptor)) {
            let fanOutDiagnostics = this.createFanOutRouteDiagnostics(message, descriptor);
            if (fanOutDiagnostics != null) {
                return fanOutDiagnostics;
            }
        }

        let match = this.resolveRouteMatch(
            descriptor.name,
            descriptor.family,
            descriptor.room,
            descriptor.allowFallback
        );
        let delivery = match.route instanceof MessageSubscriptionHub
            && typeof match.route.getDeliveryDiagnostics === "function"
            ? match.route.getDeliveryDiagnostics(typeof message === "string"
                ? {
                    name: descriptor.name,
                    family: descriptor.family,
                    room: descriptor.room
                }
                : message)
            : null;

        let diagnostics = {
            name: descriptor.name,
            family: descriptor.family,
            room: descriptor.room,
            policy: descriptor.policy,
            allowFallback: descriptor.allowFallback,
            routeFound: match.route != null,
            routeType: resolveRouteType(match.route),
            selected: match.selected,
            attempts: match.attempts,
            delivery: delivery
        };

        if (match.route instanceof MessageHandlerBinding) {
            let ownerDiagnostics = isOwnerRoutedMessage(descriptor)
                ? this.createSingleOwnerRouteDiagnostics(match.route, message)
                : this.createSingleOwnerRouteDiagnostics(match.route, null);
            diagnostics.ownerRouting = ownerDiagnostics;
            diagnostics.routeFound = ownerDiagnostics.targetResolved;
            if (ownerDiagnostics.selectedOwner != null) {
                diagnostics.owner = ownerDiagnostics.selectedOwner;
            }
        }

        if (match.route instanceof MessageOwnerRouteHub) {
            let ownerDiagnostics = match.route.getOwnerRouteDiagnostics(message);
            diagnostics.ownerRouting = ownerDiagnostics;
            diagnostics.routeFound = ownerDiagnostics.targetResolved;
            if (ownerDiagnostics.selectedOwner != null) {
                diagnostics.owner = ownerDiagnostics.selectedOwner;
            }
        }

        if (match.route instanceof MessageSubscriptionHub
            && typeof match.route.getPublisherDiagnostics === "function") {
            diagnostics.publisher = match.route.getPublisherDiagnostics();
        }

        return diagnostics;
    }

    createFanOutRouteDiagnostics(message, descriptor) {
        let result = this.resolveFanOutRouteMatchResult(
            descriptor.name,
            descriptor.family,
            descriptor.room,
            descriptor.allowFallback
        );

        if (result.matches.length === 0 && !isFanOutMessage(descriptor)) {
            return null;
        }

        let selected = result.matches.length > 0 ? result.matches[0].selected : null;
        let publisherDiagnostics = this.createFanOutPublisherDiagnostics(result.matches);
        let diagnostics = {
            name: descriptor.name,
            family: descriptor.family,
            room: descriptor.room,
            policy: descriptor.policy,
            allowFallback: descriptor.allowFallback,
            routeFound: result.matches.length > 0,
            routeType: result.matches.length > 0 ? BUS_ROUTE_TYPES.FAN_OUT : null,
            selected: selected,
            attempts: result.attempts,
            delivery: this.createAggregateFanOutDelivery(message, descriptor, result.matches),
            routeMatchCount: result.matches.length,
            routeMatches: this.createFanOutRouteMatchDiagnostics(message, descriptor, result.matches)
        };

        if (publisherDiagnostics.publisher != null) {
            diagnostics.publisher = publisherDiagnostics.publisher;
        }
        if (publisherDiagnostics.publisherCount != null) {
            diagnostics.publisherCount = publisherDiagnostics.publisherCount;
        }
        if (publisherDiagnostics.publishers.length > 1) {
            diagnostics.publishers = publisherDiagnostics.publishers;
        }

        return diagnostics;
    }

    createFanOutRouteMatchDiagnostics(message, descriptor, matches = []) {
        let diagnosticsMessage = this.createDiagnosticsMessage(message, descriptor);
        let diagnostics = [];

        for (let i = 0; i < matches.length; i++) {
            let route = matches[i] != null ? matches[i].route : null;
            if (!(route instanceof MessageSubscriptionHub)) {
                continue;
            }

            let publisherDiagnostics = this.createFanOutPublisherDiagnostics([matches[i]]);
            let entry = {
                routeType: BUS_ROUTE_TYPES.FAN_OUT,
                selected: matches[i].selected,
                delivery: typeof route.getDeliveryDiagnostics === "function"
                    ? route.getDeliveryDiagnostics(diagnosticsMessage)
                    : null
            };

            if (publisherDiagnostics.publisher != null) {
                entry.publisher = publisherDiagnostics.publisher;
            }
            if (publisherDiagnostics.publisherCount != null) {
                entry.publisherCount = publisherDiagnostics.publisherCount;
            }
            if (publisherDiagnostics.publishers.length > 1) {
                entry.publishers = publisherDiagnostics.publishers;
            }

            diagnostics.push(entry);
        }

        return diagnostics;
    }

    createAggregateFanOutDelivery(message, descriptor, matches = []) {
        if (matches.length === 0) {
            return null;
        }

        let diagnosticsMessage = this.createDiagnosticsMessage(message, descriptor);
        let routes = [];
        let subscriberKeys = [];

        for (let i = 0; i < matches.length; i++) {
            let route = matches[i] != null ? matches[i].route : null;
            let delivery = route instanceof MessageSubscriptionHub
                && typeof route.getDeliveryDiagnostics === "function"
                ? route.getDeliveryDiagnostics(diagnosticsMessage)
                : null;
            let deliveryRoutes = delivery != null && Array.isArray(delivery.routes)
                ? delivery.routes
                : [];

            for (let j = 0; j < deliveryRoutes.length; j++) {
                let deliveryRoute = deliveryRoutes[j];
                routes.push(deliveryRoute);
                let subscribers = deliveryRoute != null && Array.isArray(deliveryRoute.subscribers)
                    ? deliveryRoute.subscribers
                    : [];
                for (let k = 0; k < subscribers.length; k++) {
                    let key = this.createSubscriberDiagnosticKey(subscribers[k], i, j, k);
                    if (subscriberKeys.indexOf(key) === -1) {
                        subscriberKeys.push(key);
                    }
                }
            }
        }

        return {
            name: descriptor.name,
            family: descriptor.family,
            room: descriptor.room,
            routeCount: routes.length,
            subscriberCount: subscriberKeys.length,
            routes: routes
        };
    }

    createDiagnosticsMessage(message, descriptor) {
        return typeof message === "string"
            ? {
                name: descriptor.name,
                family: descriptor.family,
                room: descriptor.room
            }
            : message;
    }

    createSubscriberDiagnosticKey(subscriber = null, routeIndex = 0, deliveryRouteIndex = 0, subscriberIndex = 0) {
        let pluginId = subscriber != null && typeof subscriber.pluginId === "string" ? subscriber.pluginId : null;
        let instanceId = subscriber != null && typeof subscriber.instanceId === "string" ? subscriber.instanceId : null;
        if (pluginId != null || instanceId != null) {
            return [pluginId || "", instanceId || ""].join("\u0000");
        }
        return ["anonymous", routeIndex, deliveryRouteIndex, subscriberIndex].join("\u0000");
    }

    createFanOutPublisherDiagnostics(matches = []) {
        let publishers = [];
        let publisherKeys = [];
        let publisherCount = 0;

        for (let i = 0; i < matches.length; i++) {
            let route = matches[i] != null ? matches[i].route : null;
            if (!(route instanceof MessageSubscriptionHub)) {
                continue;
            }

            let routePublisherCount = typeof route.getPublisherCount === "function"
                ? route.getPublisherCount()
                : 0;
            publisherCount += routePublisherCount;

            if (typeof route.getPublisherDiagnosticsList !== "function") {
                continue;
            }

            let routePublishers = route.getPublisherDiagnosticsList();
            for (let j = 0; j < routePublishers.length; j++) {
                let publisher = routePublishers[j];
                let key = this.createSubscriberDiagnosticKey(publisher, i, 0, j);
                if (publisherKeys.indexOf(key) === -1) {
                    publisherKeys.push(key);
                    publishers.push(publisher);
                }
            }
        }

        return {
            publisher: publishers.length > 0
                ? publishers[0]
                : (matches.length > 0 ? {pluginId: null, instanceId: null} : null),
            publisherCount: matches.length > 0 ? publisherCount : null,
            publishers: publishers
        };
    }

    getRouteTableDiagnostics() {
        let routes = [];
        for (let [messageName, families] of this.messageRoutes.entries()) {
            if (!(families instanceof Map) || families.size === 0) {
                continue;
            }

            for (let [familyKey, bucket] of families.entries()) {
                if (!(bucket instanceof Map) || bucket.size === 0) {
                    continue;
                }

                for (let [roomKey, route] of bucket.entries()) {
                    routes.push(this.createRouteTableEntry(messageName, familyKey, roomKey, route));
                }
            }
        }

        routes.sort(compareRouteTableDiagnostics);
        let roomSummaries = this.createRouteRoomSummaries(routes);
        let coverage = this.createRouteTableCoverageSummary(routes, roomSummaries);

        return {
            routeCount: routes.length,
            ownerRouteCount: routes.filter((route) => route.routeType === BUS_ROUTE_TYPES.OWNER).length,
            fanOutRouteCount: routes.filter((route) => route.routeType === BUS_ROUTE_TYPES.FAN_OUT).length,
            unknownRouteCount: routes.filter((route) => route.routeType === BUS_ROUTE_TYPES.UNKNOWN).length,
            unscopedRouteCount: coverage.unscopedRouteCount,
            subscriptionRouteCount: coverage.subscriptionRouteCount,
            subscriptionSubscriberCount: coverage.subscriptionSubscriberCount,
            unscopedSubscriptionRouteCount: coverage.unscopedSubscriptionRouteCount,
            unscopedSubscriptionSubscriberCount: coverage.unscopedSubscriptionSubscriberCount,
            globalSubscriptionRouteCount: coverage.globalSubscriptionRouteCount,
            globalSubscriptionSubscriberCount: coverage.globalSubscriptionSubscriberCount,
            coverage: coverage,
            roomCount: roomSummaries.length,
            roomSummaries: roomSummaries,
            routes: routes
        };
    }

    createRouteTableCoverageSummary(routes = [], roomSummaries = []) {
        let subscriptionRouteCount = 0;
        let subscriptionSubscriberCount = 0;
        let unscopedRouteCount = 0;
        let unscopedRoutes = [];
        let unscopedSubscriptionRoutes = [];
        let globalSubscriptionRoutes = [];
        let globalSubscriptionRouteCount = 0;
        let globalSubscriptionSubscriberCount = 0;

        for (let i = 0; i < routes.length; i++) {
            let route = routes[i];
            if (route == null || typeof route !== "object") {
                continue;
            }

            if (route.roomKey === UNSCOPED_ROUTE_KEY) {
                unscopedRouteCount++;
                unscopedRoutes.push(this.createRouteCoverageDescriptor(route));
            }

            subscriptionRouteCount += resolveCount(route.subscriptionRouteCount);
            subscriptionSubscriberCount += resolveCount(route.subscriberCount);

            if (!Array.isArray(route.subscriptions)) {
                continue;
            }

            for (let j = 0; j < route.subscriptions.length; j++) {
                let subscription = route.subscriptions[j];
                if (subscription == null || typeof subscription !== "object") {
                    continue;
                }

                if (subscription.roomKey === UNSCOPED_ROUTE_KEY) {
                    unscopedSubscriptionRoutes.push(this.createSubscriptionCoverageDescriptor(route, subscription));
                }

                if (subscription.scope === TRANSPORT_MESSAGE_SCOPES.GLOBAL) {
                    globalSubscriptionRouteCount++;
                    globalSubscriptionSubscriberCount += resolveCount(subscription.subscriberCount);
                    globalSubscriptionRoutes.push(this.createSubscriptionCoverageDescriptor(route, subscription));
                }
            }
        }

        let unscopedSummary = findRoomSummary(roomSummaries, UNSCOPED_ROUTE_KEY);
        return {
            unscopedRouteCount: unscopedRouteCount,
            subscriptionRouteCount: subscriptionRouteCount,
            subscriptionSubscriberCount: subscriptionSubscriberCount,
            unscopedSubscriptionRouteCount: resolveCount(unscopedSummary != null
                ? unscopedSummary.subscriptionRouteCount
                : null),
            unscopedSubscriptionSubscriberCount: resolveCount(unscopedSummary != null
                ? unscopedSummary.subscriberCount
                : null),
            globalSubscriptionRouteCount: globalSubscriptionRouteCount,
            globalSubscriptionSubscriberCount: globalSubscriptionSubscriberCount,
            unscopedRoutes: unscopedRoutes,
            unscopedSubscriptionRoutes: unscopedSubscriptionRoutes,
            globalSubscriptionRoutes: globalSubscriptionRoutes
        };
    }

    createRouteCoverageDescriptor(route = null) {
        let descriptor = {
            name: route != null && typeof route.name === "string" ? route.name : null,
            family: route != null && typeof route.family === "string" ? route.family : null,
            familyKey: route != null && typeof route.familyKey === "string" ? route.familyKey : null,
            room: route != null && typeof route.room === "string" ? route.room : null,
            roomKey: route != null && typeof route.roomKey === "string" ? route.roomKey : null,
            routeType: route != null && typeof route.routeType === "string" ? route.routeType : null
        };

        if (route != null && route.owner != null) {
            descriptor.owner = cloneRuntimeIdentity(route.owner);
        }
        if (route != null && route.publisher != null) {
            descriptor.publisher = cloneRuntimeIdentity(route.publisher);
        }
        if (route != null && Array.isArray(route.publishers)) {
            descriptor.publishers = cloneRuntimeIdentityList(route.publishers);
            descriptor.publisherCount = resolveCount(route.publisherCount);
        }
        if (route != null && Number.isInteger(route.subscriptionRouteCount)) {
            descriptor.subscriptionRouteCount = route.subscriptionRouteCount;
        }
        if (route != null && Number.isInteger(route.subscriberCount)) {
            descriptor.subscriberCount = route.subscriberCount;
        }

        return descriptor;
    }

    createSubscriptionCoverageDescriptor(route = null, subscription = null) {
        let descriptor = {
            name: subscription != null && typeof subscription.name === "string"
                ? subscription.name
                : (route != null && typeof route.name === "string" ? route.name : null),
            family: subscription != null && typeof subscription.family === "string" ? subscription.family : null,
            familyKey: subscription != null && typeof subscription.familyKey === "string"
                ? subscription.familyKey
                : null,
            scope: subscription != null && typeof subscription.scope === "string" ? subscription.scope : null,
            room: subscription != null && typeof subscription.room === "string" ? subscription.room : null,
            roomKey: subscription != null && typeof subscription.roomKey === "string" ? subscription.roomKey : null,
            subscriberCount: subscription != null ? resolveCount(subscription.subscriberCount) : 0,
            subscribers: cloneRuntimeIdentityList(subscription != null ? subscription.subscribers : null),
            route: this.createRouteCoverageDescriptor(route)
        };

        return descriptor;
    }

    createRouteRoomSummaries(routes = []) {
        let summaries = new Map();
        let ensureSummary = (roomKey) => {
            let normalizedRoomKey = roomKey == null ? UNSCOPED_ROUTE_KEY : roomKey;
            if (!summaries.has(normalizedRoomKey)) {
                summaries.set(normalizedRoomKey, createRouteRoomSummary(normalizedRoomKey));
            }
            return summaries.get(normalizedRoomKey);
        };

        for (let i = 0; i < routes.length; i++) {
            let route = routes[i];
            let summary = ensureSummary(route.roomKey);
            summary.routeCount++;
            if (route.routeType === BUS_ROUTE_TYPES.OWNER) {
                summary.ownerRouteCount++;
            } else if (route.routeType === BUS_ROUTE_TYPES.FAN_OUT) {
                summary.fanOutRouteCount++;
            } else if (route.routeType === BUS_ROUTE_TYPES.UNKNOWN) {
                summary.unknownRouteCount++;
            }

            if (!Array.isArray(route.subscriptions)) {
                continue;
            }

            for (let j = 0; j < route.subscriptions.length; j++) {
                let subscription = route.subscriptions[j];
                let subscriptionSummary = ensureSummary(subscription.roomKey);
                subscriptionSummary.subscriptionRouteCount++;
                subscriptionSummary.subscriberCount += Number.isInteger(subscription.subscriberCount)
                    ? subscription.subscriberCount
                    : 0;
            }
        }

        return Array.from(summaries.values()).sort(compareRouteRoomDiagnostics);
    }

    createRouteTableEntry(messageName, familyKey, roomKey, route) {
        let routeType = resolveRouteType(route);
        let entry = {
            name: messageName,
            family: resolveFamilyFromRouteKey(familyKey),
            familyKey: familyKey,
            room: resolveRoomFromRouteKey(roomKey),
            roomKey: roomKey,
            routeType: routeType
        };

        if (route instanceof MessageHandlerBinding) {
            let plugin = typeof route.getPlugin === "function" ? route.getPlugin() : route.plugin;
            entry.owner = createOwnerRouteTarget(plugin);
        }

        if (route instanceof MessageOwnerRouteHub) {
            let ownerDiagnostics = route.getOwnerRouteDiagnostics({
                name: messageName
            });
            entry.ownerCount = ownerDiagnostics.ownerCount;
            entry.owners = ownerDiagnostics.owners;
        }

        if (route instanceof MessageSubscriptionHub && typeof route.getSubscriptionDiagnostics === "function") {
            if (typeof route.getPublisherDiagnostics === "function") {
                entry.publisher = route.getPublisherDiagnostics();
            }
            if (typeof route.getPublisherDiagnosticsList === "function") {
                let publishers = route.getPublisherDiagnosticsList();
                if (publishers.length === 0) {
                    entry.publisherCount = 0;
                } else if (publishers.length > 1) {
                    entry.publishers = publishers;
                    entry.publisherCount = publishers.length;
                }
            }
            let subscriptions = route.getSubscriptionDiagnostics(messageName);
            entry.subscriptionRouteCount = subscriptions.routeCount;
            entry.subscriberCount = subscriptions.subscriberCount;
            entry.subscriptions = subscriptions.routes;
        }

        return entry;
    }

    createDispatchRouteDescriptor(message) {
        let descriptor = {
            name: typeof message === "string" ? resolveString(message) : resolveBusMessageName(message),
            family: typeof message === "string" ? null : resolveBusMessageFamily(message),
            room: typeof message === "string" ? null : resolveBusMessageRoom(message)
        };
        descriptor.policy = resolveMessageRoutingPolicy(descriptor);
        descriptor.allowFallback = this.shouldAllowRouteFallback(descriptor);
        return descriptor;
    }

    resolveRouteMatch(messageName, family = null, room = null, allowFallback = true) {
        let result = this.resolveRouteMatches(messageName, family, room, allowFallback);
        let match = result.matches.length > 0 ? result.matches[0] : null;
        return {
            route: match != null ? match.route : null,
            selected: match != null ? match.selected : null,
            attempts: result.attempts
        };
    }

    resolveRouteMatches(
        messageName,
        family = null,
        room = null,
        allowFallback = true,
        {collectAll = false} = {}
    ) {
        let roomKeys = allowFallback === true
            ? resolveRoomRouteKeys(room, {
                includeUnscoped: true
            })
            : [resolveRouteKey(room)];
        let families = family != null && allowFallback === true
            ? [family, null]
            : [family];
        let exactRoomKey = resolveRouteKey(room);
        let attempts = [];
        let matches = [];

        for (let i = 0; i < families.length; i++) {
            let currentFamily = families[i];
            for (let j = 0; j < roomKeys.length; j++) {
                let bucket = this.getFamilyBucket(messageName, currentFamily, false);
                let attempt = this.createRouteAttemptDiagnostic({
                    requestedFamily: family,
                    requestedRoomKey: exactRoomKey,
                    family: currentFamily,
                    roomKey: roomKeys[j],
                    bucketFound: bucket instanceof Map,
                    routeFound: false
                });
                if (!(bucket instanceof Map)) {
                    attempts.push(attempt);
                    continue;
                }

                let route = bucket.get(roomKeys[j]) || null;
                attempt.routeFound = route != null;
                attempt.routeType = resolveRouteType(route);
                attempt.reason = route != null ? "matched" : "room-route-missing";
                attempts.push(attempt);

                if (route != null) {
                    matches.push({
                        route: route,
                        selected: attempt
                    });
                    if (collectAll !== true) {
                        return {
                            matches: matches,
                            attempts: attempts
                        };
                    }
                }
            }
        }

        return {
            matches: matches,
            attempts: attempts
        };
    }

    createRouteAttemptDiagnostic({
        requestedFamily = null,
        requestedRoomKey = UNSCOPED_ROUTE_KEY,
        family = null,
        roomKey = UNSCOPED_ROUTE_KEY,
        bucketFound = false,
        routeFound = false,
        routeType = null,
        reason = null
    } = {}) {
        let familyFallback = requestedFamily !== family;
        let roomFallback = requestedRoomKey !== roomKey;
        return {
            family: family,
            familyKey: resolveFamilyKey(family),
            room: resolveRoomFromRouteKey(roomKey),
            roomKey: roomKey,
            fallback: familyFallback || roomFallback,
            familyFallback: familyFallback,
            roomFallback: roomFallback,
            bucketFound: bucketFound === true,
            routeFound: routeFound === true,
            routeType: routeType,
            reason: reason != null ? reason : (bucketFound === true ? "room-route-missing" : "family-route-missing")
        };
    }

    resolveAcceptMessageMap(plugin) {
        let transport = plugin != null && typeof plugin.getTransportMessageDescriptors === "function"
            ? plugin.getTransportMessageDescriptors()
            : null;
        return transport != null && typeof transport === "object" && transport.accept != null
            ? transport.accept
            : {};
    }

    resolvePublishedMessageMap(plugin) {
        let transport = plugin != null && typeof plugin.getTransportMessageDescriptors === "function"
            ? plugin.getTransportMessageDescriptors()
            : null;
        return transport != null && typeof transport === "object" && transport.publish != null
            ? transport.publish
            : {};
    }

    resolveSubscribeMessageMap(plugin) {
        let transport = plugin != null && typeof plugin.getTransportMessageDescriptors === "function"
            ? plugin.getTransportMessageDescriptors()
            : null;
        return transport != null && typeof transport === "object" && transport.subscribe != null
            ? transport.subscribe
            : {};
    }

    resolvePluginDefinition(plugin) {
        let instanceDefinition = resolvePluginDefinitionDescriptor(plugin);
        if (instanceDefinition != null) {
            return instanceDefinition;
        }

        let pluginId = resolvePluginId(plugin);
        if (pluginId != null
            && this.pluginDefinitionRegistry != null
            && typeof this.pluginDefinitionRegistry.getDefinition === "function") {
            let instanceId = resolvePluginInstanceId(plugin);
            let definition = this.pluginDefinitionRegistry.getDefinition(instanceId != null
                ? {
                    pluginId: pluginId,
                    instanceId: instanceId
                }
                : pluginId);
            if (definition != null) {
                return definition;
            }
        }

        return null;
    }

    createRouteDescriptors(descriptorMap) {
        let routes = [];
        for (let messageName of Object.getOwnPropertyNames(descriptorMap)) {
            routes.push(this.createRouteDescriptor(messageName, descriptorMap[messageName]));
        }
        return routes;
    }

    createRouteDescriptor(messageName, descriptor = null) {
        return {
            name: resolveString(messageName),
            family: resolveTransportMessageFamily(descriptor),
            room: resolveTransportMessageRoom(descriptor),
            scope: resolveTransportMessageScope(descriptor),
            routing: descriptor != null && typeof descriptor === "object" && typeof descriptor.routing === "string"
                ? descriptor.routing
                : null
        };
    }

    resolveAcceptedRouteDescriptors(plugin) {
        let definition = this.resolvePluginDefinition(plugin);
        let descriptorMap = definition != null
            ? resolveAcceptedMessageDescriptors(definition)
            : normalizeTransportMessageDescriptors(this.resolveAcceptMessageMap(plugin));
        return this.createRouteDescriptors(descriptorMap);
    }

    resolvePublishedRouteDescriptors(plugin) {
        let definition = this.resolvePluginDefinition(plugin);
        let descriptorMap = definition != null
            ? resolvePublishedMessageDescriptors(definition)
            : normalizeTransportMessageDescriptors(this.resolvePublishedMessageMap(plugin));
        return this.createRouteDescriptors(descriptorMap);
    }

    resolveSubscribedRouteDescriptors(plugin) {
        let definition = this.resolvePluginDefinition(plugin);
        let descriptorMap = definition != null
            ? resolveSubscribedMessageDescriptors(definition)
            : normalizeTransportMessageDescriptors(this.resolveSubscribeMessageMap(plugin));
        return this.createRouteDescriptors(descriptorMap);
    }

    assertRouteVacant(messageName, family = null, room = null) {
        if (this.resolveExactRoute(messageName, family, room) != null) {
            throw new Error(this.createDuplicateMessageError(messageName, family, room));
        }
    }

    assertOwnerRouteAvailable(plugin, messageName, family = null, room = null) {
        let route = this.resolveExactRoute(messageName, family, room);
        if (route == null) {
            return;
        }

        let binding = new MessageHandlerBinding(plugin, this.pluginRuntimeCoordinator);
        if (route instanceof MessageOwnerRouteHub && route.canAdd(binding)) {
            return;
        }

        if (route instanceof MessageHandlerBinding) {
            let existingPlugin = typeof route.getPlugin === "function" ? route.getPlugin() : route.plugin;
            let existingTargetKey = createOwnerRouteTargetKey(createOwnerRouteTarget(existingPlugin));
            let nextTargetKey = createOwnerRouteTargetKey(createOwnerRouteTarget(plugin));
            if (existingTargetKey != null && nextTargetKey != null && existingTargetKey !== nextTargetKey) {
                return;
            }
        }

        throw new Error(this.createDuplicateMessageError(messageName, family, room));
    }

    assertAcceptRoutingPolicy(descriptor) {
        if (isFanOutMessage(descriptor)) {
            throw new Error("Message " + descriptor.name + " is fan-out routed and cannot be registered as an accepted owner route");
        }
    }

    assertSubscribeRoutingPolicy(descriptor) {
        if (isOwnerRoutedMessage(descriptor)) {
            throw new Error("Message " + descriptor.name + " is owner routed and cannot be registered as a fan-out subscription");
        }
    }

    assertPublishRoutingPolicy(descriptor) {
        if (isOwnerRoutedMessage(descriptor)) {
            throw new Error("Message " + descriptor.name + " is owner routed and cannot be registered as a published fan-out route");
        }
    }

    createDuplicateMessageError(messageName, family = null, room = null) {
        if (family == null && room == null) {
            return "Message " + messageName + " already registered!";
        }

        if (family != null && room == null) {
            return "Message " + messageName + " already registered in family " + family + "!";
        }

        if (family == null) {
            return "Message " + messageName + " already registered in room " + room + "!";
        }

        return "Message " + messageName + " already registered in family " + family + " and room " + room + "!";
    }

    createUnregisteredMessageError(messageName, family = null, room = null) {
        if (family == null && room == null) {
            return "Messages with the name " + messageName + " is not registered!";
        }

        if (family != null && room == null) {
            return "Messages with the name " + messageName + " in family " + family + " is not registered!";
        }

        if (family == null) {
            return "Messages with the name " + messageName + " in room " + room + " is not registered!";
        }

        return "Messages with the name " + messageName + " in family " + family + " and room " + room + " is not registered!";
    }

    createNoTargetOwnerRouteError(message = null) {
        let name = typeof message === "string"
            ? message
            : message != null && typeof message.name === "string"
                ? message.name
                : "message";
        return "Message " + name + " has no owner route for meta.target";
    }
}
