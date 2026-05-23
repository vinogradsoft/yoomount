function resolveObject(value = null) {
    return value != null && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function resolveArray(value = null) {
    return Array.isArray(value) ? value : [];
}

function resolveCount(value, fallback = 0) {
    return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function resolveString(value = null) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function incrementCount(map, key) {
    if (typeof key !== "string" || key.length === 0) {
        return;
    }

    map.set(key, (map.get(key) || 0) + 1);
}

function countMapToList(map, keyName) {
    return Array.from(map.entries())
        .map(([value, count]) => ({
            [keyName]: value,
            count: count
        }))
        .sort((first, second) => first[keyName].localeCompare(second[keyName]));
}

function countBy(items = [], keyName, resolveKey) {
    let map = new Map();
    for (let i = 0; i < items.length; i++) {
        incrementCount(map, resolveKey(items[i]));
    }
    return countMapToList(map, keyName);
}

function pushBlockingReason(target, reason, count = 1) {
    let normalizedCount = resolveCount(count, 0);
    if (normalizedCount === 0) {
        return;
    }

    target.push({
        reason: reason,
        count: normalizedCount
    });
}

function createRoomCoverage(items = []) {
    let roomCounts = new Map();
    let unscopedCount = 0;

    for (let i = 0; i < items.length; i++) {
        let item = resolveObject(items[i]);
        let room = item != null ? resolveString(item.room) : null;
        if (room == null) {
            unscopedCount++;
            continue;
        }
        incrementCount(roomCounts, room);
    }

    let rooms = countMapToList(roomCounts, "room");
    return {
        count: items.length,
        roomCount: rooms.length,
        unscopedCount: unscopedCount,
        rooms: rooms
    };
}

function createRoomCoverageSummary(routeDiagnostics = [], skipped = []) {
    return {
        replayable: createRoomCoverage(routeDiagnostics),
        skipped: createRoomCoverage(skipped)
    };
}

function countReplayRouteDiagnostics(routeDiagnostics = []) {
    let routeFoundCount = 0;
    let routeMissingCount = 0;
    let ownerRouteCount = 0;
    let fanOutRouteCount = 0;
    let unknownRouteCount = 0;
    let routeUnavailableCount = 0;
    let fallbackRouteCount = 0;
    let familyFallbackRouteCount = 0;
    let roomFallbackRouteCount = 0;
    let routeErrorCount = 0;
    let routeDiagnosticsErrorCount = 0;
    let routeTypeCounts = new Map();

    for (let i = 0; i < routeDiagnostics.length; i++) {
        let entry = resolveObject(routeDiagnostics[i]);
        let summary = entry != null ? resolveObject(entry.routeSummary) : null;
        let routeType = summary != null ? resolveString(summary.routeType) : null;

        if (entry != null && entry.error != null) {
            routeErrorCount++;
        }
        if (entry != null && entry.routeDiagnosticsError != null) {
            routeDiagnosticsErrorCount++;
        }
        if (entry != null && entry.routeDiagnosticsAvailable === false) {
            routeUnavailableCount++;
            continue;
        }
        if (summary == null) {
            continue;
        }

        if (summary.routeFound === true) {
            routeFoundCount++;
        } else {
            routeMissingCount++;
        }

        incrementCount(routeTypeCounts, routeType);
        if (routeType === "owner") {
            ownerRouteCount++;
        } else if (routeType === "fan-out") {
            fanOutRouteCount++;
        } else if (routeType != null) {
            unknownRouteCount++;
        }

        if (summary.fallbackUsed === true) {
            fallbackRouteCount++;
        }
        if (summary.familyFallbackUsed === true) {
            familyFallbackRouteCount++;
        }
        if (summary.roomFallbackUsed === true) {
            roomFallbackRouteCount++;
        }
    }

    return {
        diagnosticCount: routeDiagnostics.length,
        routeFoundCount: routeFoundCount,
        routeMissingCount: routeMissingCount,
        ownerRouteCount: ownerRouteCount,
        fanOutRouteCount: fanOutRouteCount,
        unknownRouteCount: unknownRouteCount,
        routeUnavailableCount: routeUnavailableCount,
        fallbackRouteCount: fallbackRouteCount,
        familyFallbackRouteCount: familyFallbackRouteCount,
        roomFallbackRouteCount: roomFallbackRouteCount,
        routeErrorCount: routeErrorCount,
        routeDiagnosticsErrorCount: routeDiagnosticsErrorCount,
        routeTypeCounts: countMapToList(routeTypeCounts, "routeType")
    };
}

function createFilterSummary(source = null, skipped = []) {
    let filterSummary = resolveObject(source);
    return {
        filterDecisionCount: resolveCount(filterSummary != null ? filterSummary.filterDecisionCount : null, 0),
        allowedByFilterCount: resolveCount(filterSummary != null ? filterSummary.allowedByFilterCount : null, 0),
        blockedByFilterCount: resolveCount(filterSummary != null ? filterSummary.blockedByFilterCount : null, 0),
        skippedReasons: Array.isArray(filterSummary != null ? filterSummary.skippedReasons : null)
            ? filterSummary.skippedReasons.slice()
            : countBy(skipped, "reason", (item) => item != null ? item.reason : null),
        filterReasons: Array.isArray(filterSummary != null ? filterSummary.filterReasons : null)
            ? filterSummary.filterReasons.slice()
            : [],
        roomMatches: filterSummary != null && filterSummary.roomMatches != null
            ? filterSummary.roomMatches
            : {
                allow: {
                    count: 0,
                    rules: []
                },
                exclude: {
                    count: 0,
                    rules: []
                }
            }
    };
}

export function createBusReplayPreflightSummary(preflight = null) {
    let source = resolveObject(preflight);
    let skipped = resolveArray(source != null ? source.skipped : null);
    let missingHandlers = resolveArray(source != null ? source.missingHandlers : null);
    let validationErrors = resolveArray(source != null ? source.validationErrors : null);
    let causalityPolicyErrors = resolveArray(source != null ? source.causalityPolicyErrors : null);
    let causalityWarnings = resolveArray(source != null ? source.causalityWarnings : null);
    let routeDiagnostics = resolveArray(source != null ? source.routeDiagnostics : null);
    let filterSummary = resolveObject(source != null ? source.filterSummary : null);
    let remapDiagnostics = resolveObject(source != null ? source.remapDiagnostics : null);
    let remapWarnings = resolveArray(remapDiagnostics != null ? remapDiagnostics.warnings : null);
    let replayableCount = resolveCount(
        source != null ? source.replayableCount : null,
        filterSummary != null ? resolveCount(filterSummary.replayableCount, 0) : 0
    );
    let skippedCount = filterSummary != null
        ? resolveCount(filterSummary.skippedCount, skipped.length)
        : skipped.length;
    let totalCount = filterSummary != null
        ? resolveCount(filterSummary.totalCount, replayableCount + skippedCount)
        : replayableCount + skippedCount;
    let senderAvailable = source != null && source.senderAvailable === true;
    let messageRouterAvailable = source != null && source.messageRouterAvailable === true;
    let blockingReasons = [];

    if (!senderAvailable) {
        pushBlockingReason(blockingReasons, "sender-unavailable");
    }
    if (!messageRouterAvailable) {
        pushBlockingReason(blockingReasons, "message-router-unavailable");
    }
    if (replayableCount === 0) {
        pushBlockingReason(blockingReasons, "empty-replay-plan");
    }
    pushBlockingReason(blockingReasons, "missing-handler", missingHandlers.length);
    pushBlockingReason(blockingReasons, "validation-error", validationErrors.length);
    pushBlockingReason(blockingReasons, "causality-policy-error", causalityPolicyErrors.length);

    return {
        ok: source != null && source.ok === true,
        status: source != null && source.ok === true ? "ready" : "blocked",
        totalCount: totalCount,
        replayableCount: replayableCount,
        skippedCount: skippedCount,
        senderAvailable: senderAvailable,
        messageRouterAvailable: messageRouterAvailable,
        blockingIssueCount: blockingReasons.reduce((total, entry) => total + entry.count, 0),
        blockingReasons: blockingReasons,
        missingHandlerCount: missingHandlers.length,
        validationErrorCount: validationErrors.length,
        causalityPolicyErrorCount: causalityPolicyErrors.length,
        causalityPolicyReasons: countBy(causalityPolicyErrors, "reason", (item) => item != null ? item.reason : null),
        causalityWarningCount: causalityWarnings.length,
        causalityWarningReasons: countBy(causalityWarnings, "reason", (item) => item != null ? item.code : null),
        remap: {
            active: remapDiagnostics != null && remapDiagnostics.active === true,
            ruleCount: resolveArray(remapDiagnostics != null ? remapDiagnostics.rules : null).length,
            applicationCount: resolveArray(remapDiagnostics != null ? remapDiagnostics.applications : null).length,
            warningCount: remapWarnings.length,
            warningReasons: countBy(remapWarnings, "reason", (item) => item != null ? item.code : null)
        },
        rooms: createRoomCoverageSummary(routeDiagnostics, skipped),
        filter: createFilterSummary(filterSummary, skipped),
        route: countReplayRouteDiagnostics(routeDiagnostics)
    };
}
