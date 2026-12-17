function countIssuesBySeverity(issues = [], severity) {
    return issues.filter((issue) => issue != null && issue.severity === severity).length;
}

function resolveDiagnosticSummaryNumber(summary = null, key) {
    let value = summary != null && typeof summary === "object" ? summary[key] : null;
    return Number.isFinite(value) ? value : 0;
}

function hasRuntimeIdentity(identity = null) {
    return identity != null
        && typeof identity === "object"
        && typeof identity.pluginId === "string"
        && identity.pluginId.length > 0
        && typeof identity.instanceId === "string"
        && identity.instanceId.length > 0;
}

function createRouteIssueDetails(route = null, details = {}) {
    let routeDetails = {
        routeIndex: details.routeIndex,
        name: route != null && typeof route.name === "string" ? route.name : null,
        family: route != null && typeof route.family === "string" ? route.family : null,
        familyKey: route != null && typeof route.familyKey === "string" ? route.familyKey : null,
        room: route != null && typeof route.room === "string" ? route.room : null,
        roomKey: route != null && typeof route.roomKey === "string" ? route.roomKey : null,
        routeType: route != null && typeof route.routeType === "string" ? route.routeType : null
    };

    return Object.assign(routeDetails, details);
}

function createRoutingDiagnosticIssue({code, severity = "error", message, details, raw = null} = {}) {
    let issue = {
        code: typeof code === "string" && code.length > 0 ? code : "routing-health-issue",
        severity: typeof severity === "string" && severity.length > 0 ? severity : "error",
        message: typeof message === "string" && message.length > 0 ? message : null
    };

    if (details != null) {
        issue.details = details;
    }
    if (raw != null) {
        issue.raw = raw;
    }

    return issue;
}

function appendRouteIdentityIssue(issues, route, routeIndex, role, identity, details = {}) {
    if (hasRuntimeIdentity(identity)) {
        return;
    }

    issues.push(createRoutingDiagnosticIssue({
        code: "route-" + role + "-missing-runtime-identity",
        severity: "error",
        message: "Route " + role + " is missing runtime identity",
        details: createRouteIssueDetails(route, {
            routeIndex: routeIndex,
            identityRole: role,
            pluginId: identity != null && typeof identity.pluginId === "string" ? identity.pluginId : null,
            instanceId: identity != null && typeof identity.instanceId === "string" ? identity.instanceId : null,
            ...details
        }),
        raw: identity
    }));
}

function appendOwnerIdentityIssues(issues, route, routeIndex) {
    if (!Array.isArray(route.owners) || route.owners.length === 0) {
        appendRouteIdentityIssue(issues, route, routeIndex, "owner", route.owner);
        return;
    }

    for (let i = 0; i < route.owners.length; i++) {
        appendRouteIdentityIssue(issues, route, routeIndex, "owner", route.owners[i], {
            ownerIndex: i
        });
    }
}

function appendSubscriberIdentityIssues(issues, route, routeIndex) {
    let subscriptions = route != null && Array.isArray(route.subscriptions)
        ? route.subscriptions
        : [];

    for (let i = 0; i < subscriptions.length; i++) {
        let subscription = subscriptions[i] != null && typeof subscriptions[i] === "object"
            ? subscriptions[i]
            : {};
        let subscribers = Array.isArray(subscription.subscribers)
            ? subscription.subscribers
            : [];

        for (let j = 0; j < subscribers.length; j++) {
            let subscriber = subscribers[j];
            if (hasRuntimeIdentity(subscriber)) {
                continue;
            }

            issues.push(createRoutingDiagnosticIssue({
                code: "route-subscriber-missing-runtime-identity",
                severity: "error",
                message: "Route subscriber is missing runtime identity",
                details: createRouteIssueDetails(route, {
                    routeIndex: routeIndex,
                    subscriptionIndex: i,
                    subscriberIndex: j,
                    scope: typeof subscription.scope === "string" ? subscription.scope : null,
                    subscriptionRoom: typeof subscription.room === "string" ? subscription.room : null,
                    subscriptionRoomKey: typeof subscription.roomKey === "string" ? subscription.roomKey : null,
                    pluginId: subscriber != null && typeof subscriber.pluginId === "string" ? subscriber.pluginId : null,
                    instanceId: subscriber != null && typeof subscriber.instanceId === "string" ? subscriber.instanceId : null
                }),
                raw: subscriber
            }));
        }
    }
}

function appendPublisherIdentityIssues(issues, route, routeIndex) {
    if (route != null && route.publisherCount === 0) {
        return;
    }

    let publishers = Array.isArray(route != null ? route.publishers : null)
        ? route.publishers
        : [];

    if (publishers.length === 0) {
        appendRouteIdentityIssue(issues, route, routeIndex, "publisher", route != null ? route.publisher : null);
        return;
    }

    for (let i = 0; i < publishers.length; i++) {
        appendRouteIdentityIssue(issues, route, routeIndex, "publisher", publishers[i]);
    }
}

function createRouteTableSummary(routeTable = null) {
    return {
        routeCount: resolveDiagnosticSummaryNumber(routeTable, "routeCount"),
        routeRoomCount: resolveDiagnosticSummaryNumber(routeTable, "roomCount"),
        ownerRouteCount: resolveDiagnosticSummaryNumber(routeTable, "ownerRouteCount"),
        fanOutRouteCount: resolveDiagnosticSummaryNumber(routeTable, "fanOutRouteCount"),
        unknownRouteCount: resolveDiagnosticSummaryNumber(routeTable, "unknownRouteCount"),
        unscopedRouteCount: resolveDiagnosticSummaryNumber(routeTable, "unscopedRouteCount"),
        subscriptionRouteCount: resolveDiagnosticSummaryNumber(routeTable, "subscriptionRouteCount"),
        subscriptionSubscriberCount: resolveDiagnosticSummaryNumber(routeTable, "subscriptionSubscriberCount"),
        unscopedSubscriptionRouteCount: resolveDiagnosticSummaryNumber(
            routeTable,
            "unscopedSubscriptionRouteCount"
        ),
        unscopedSubscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
            routeTable,
            "unscopedSubscriptionSubscriberCount"
        ),
        globalSubscriptionRouteCount: resolveDiagnosticSummaryNumber(routeTable, "globalSubscriptionRouteCount"),
        globalSubscriptionSubscriberCount: resolveDiagnosticSummaryNumber(
            routeTable,
            "globalSubscriptionSubscriberCount"
        )
    };
}

export function createRoutingHealthDiagnostics(routeTable = null) {
    let routes = routeTable != null && Array.isArray(routeTable.routes)
        ? routeTable.routes
        : [];
    let issues = [];

    for (let i = 0; i < routes.length; i++) {
        let route = routes[i] != null && typeof routes[i] === "object" ? routes[i] : {};
        if (route.routeType === "owner") {
            appendOwnerIdentityIssues(issues, route, i);
        } else if (route.routeType === "fan-out") {
            appendPublisherIdentityIssues(issues, route, i);
            appendSubscriberIdentityIssues(issues, route, i);
        } else {
            issues.push(createRoutingDiagnosticIssue({
                code: "unknown-route-type",
                severity: "error",
                message: "Route has unknown type",
                details: createRouteIssueDetails(route, {
                    routeIndex: i
                }),
                raw: route
            }));
        }
    }

    let errors = countIssuesBySeverity(issues, "error");
    let warnings = countIssuesBySeverity(issues, "warning");
    return {
        healthy: errors === 0,
        summary: Object.assign(createRouteTableSummary(routeTable), {
            issues: issues.length,
            errors: errors,
            warnings: warnings
        }),
        issues: issues
    };
}
