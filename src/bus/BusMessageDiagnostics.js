function resolveObject(value = null) {
    return value != null && typeof value === "object" ? value : null;
}

function cloneIdentity(identity = null) {
    let source = resolveObject(identity);
    if (source == null) {
        return null;
    }

    return {
        pluginId: typeof source.pluginId === "string" && source.pluginId.length > 0
            ? source.pluginId
            : null,
        instanceId: typeof source.instanceId === "string" && source.instanceId.length > 0
            ? source.instanceId
            : null
    };
}

function resolveNumber(value, fallback = 0) {
    return Number.isFinite(value) ? value : fallback;
}

function appendUnique(target, value) {
    if (typeof value !== "string" || value.length === 0 || target.indexOf(value) !== -1) {
        return;
    }

    target.push(value);
}

function collectDeliveryScopes(delivery = null) {
    let routes = delivery != null && Array.isArray(delivery.routes) ? delivery.routes : [];
    let scopes = [];
    for (let i = 0; i < routes.length; i++) {
        appendUnique(scopes, routes[i] != null ? routes[i].scope : null);
    }
    return scopes;
}

function collectDeliveryRoomKeys(delivery = null) {
    let routes = delivery != null && Array.isArray(delivery.routes) ? delivery.routes : [];
    let roomKeys = [];
    for (let i = 0; i < routes.length; i++) {
        appendUnique(roomKeys, routes[i] != null ? routes[i].roomKey : null);
    }
    return roomKeys;
}

function createSelectedRouteSummary(selected = null) {
    let source = resolveObject(selected);
    if (source == null) {
        return null;
    }

    return {
        family: typeof source.family === "string" ? source.family : null,
        familyKey: typeof source.familyKey === "string" ? source.familyKey : null,
        room: typeof source.room === "string" ? source.room : null,
        roomKey: typeof source.roomKey === "string" ? source.roomKey : null,
        routeType: typeof source.routeType === "string" ? source.routeType : null,
        fallback: source.fallback === true,
        familyFallback: source.familyFallback === true,
        roomFallback: source.roomFallback === true,
        reason: typeof source.reason === "string" ? source.reason : null
    };
}

function resolveRecipientCount(route, delivery) {
    if (route == null || route.routeFound !== true) {
        return 0;
    }

    if (route.routeType === "owner") {
        return route.owner != null ? 1 : 0;
    }

    if (route.routeType === "fan-out") {
        return resolveNumber(delivery != null ? delivery.subscriberCount : null);
    }

    return 0;
}

export function createBusRouteDiagnosticSummary(routeDiagnostics = null) {
    let route = resolveObject(routeDiagnostics);
    let delivery = route != null ? resolveObject(route.delivery) : null;
    let selected = route != null ? resolveObject(route.selected) : null;

    return {
        name: route != null && typeof route.name === "string" ? route.name : null,
        family: route != null && typeof route.family === "string" ? route.family : null,
        room: route != null && typeof route.room === "string" ? route.room : null,
        policy: route != null && typeof route.policy === "string" ? route.policy : null,
        routeFound: route != null && route.routeFound === true,
        routeType: route != null && typeof route.routeType === "string" ? route.routeType : null,
        allowFallback: route != null && route.allowFallback === true,
        fallbackUsed: selected != null && selected.fallback === true,
        familyFallbackUsed: selected != null && selected.familyFallback === true,
        roomFallbackUsed: selected != null && selected.roomFallback === true,
        attemptCount: route != null && Array.isArray(route.attempts) ? route.attempts.length : 0,
        recipientCount: resolveRecipientCount(route, delivery),
        owner: route != null ? cloneIdentity(route.owner) : null,
        publisher: route != null ? cloneIdentity(route.publisher) : null,
        deliveryRouteCount: resolveNumber(delivery != null ? delivery.routeCount : null),
        subscriberCount: resolveNumber(delivery != null ? delivery.subscriberCount : null),
        deliveryScopes: collectDeliveryScopes(delivery),
        deliveryRoomKeys: collectDeliveryRoomKeys(delivery),
        selected: createSelectedRouteSummary(selected)
    };
}

export function createBusMessageDiagnostics({
    route = null,
    causalityPolicy = null
} = {}) {
    return {
        route: route,
        routeSummary: createBusRouteDiagnosticSummary(route),
        causalityPolicy: causalityPolicy
    };
}
