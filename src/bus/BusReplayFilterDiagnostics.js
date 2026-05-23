function incrementCount(map, key) {
    if (typeof key !== "string" || key.length === 0) {
        return;
    }

    map.set(key, (map.get(key) || 0) + 1);
}

function countMapToList(map) {
    return Array.from(map.entries())
        .map(([value, count]) => ({
            value: value,
            count: count
        }))
        .sort((first, second) => first.value.localeCompare(second.value));
}

function createRoomMatchSummary(map) {
    let rules = countMapToList(map).map((entry) => ({
        rule: entry.value,
        count: entry.count
    }));
    return {
        count: rules.reduce((total, item) => total + item.count, 0),
        rules: rules
    };
}

function collectPlanFilterDecisions(plan = []) {
    let decisions = [];
    for (let i = 0; i < plan.length; i++) {
        let item = plan[i];
        if (item != null && item.filterDecision != null) {
            decisions.push(item.filterDecision);
        }
    }
    return decisions;
}

function collectSkippedFilterDecisions(skipped = []) {
    let decisions = [];
    for (let i = 0; i < skipped.length; i++) {
        let item = skipped[i];
        if (item != null && item.filterDecision != null) {
            decisions.push(item.filterDecision);
        }
    }
    return decisions;
}

export function createBusReplayFilterSummary({
    totalCount = 0,
    plan = [],
    skipped = []
} = {}) {
    let acceptedFilterDecisions = collectPlanFilterDecisions(plan);
    let skippedFilterDecisions = collectSkippedFilterDecisions(skipped);
    let skippedReasons = new Map();
    let filterReasons = new Map();
    let allowRoomRules = new Map();
    let excludeRoomRules = new Map();

    for (let i = 0; i < skipped.length; i++) {
        incrementCount(skippedReasons, skipped[i] != null ? skipped[i].reason : null);
    }

    let allFilterDecisions = acceptedFilterDecisions.concat(skippedFilterDecisions);
    for (let i = 0; i < allFilterDecisions.length; i++) {
        let decision = allFilterDecisions[i];
        if (decision == null || typeof decision !== "object") {
            continue;
        }
        if (decision.ok !== true) {
            incrementCount(filterReasons, decision.reason);
        }

        let roomMatches = decision.roomMatches != null && typeof decision.roomMatches === "object"
            ? decision.roomMatches
            : null;
        if (roomMatches == null) {
            continue;
        }
        incrementCount(allowRoomRules, roomMatches.allow);
        incrementCount(excludeRoomRules, roomMatches.exclude);
    }

    return {
        totalCount: Number.isInteger(totalCount) && totalCount >= 0 ? totalCount : 0,
        replayableCount: Array.isArray(plan) ? plan.length : 0,
        skippedCount: Array.isArray(skipped) ? skipped.length : 0,
        skippedReasons: countMapToList(skippedReasons).map((entry) => ({
            reason: entry.value,
            count: entry.count
        })),
        filterDecisionCount: allFilterDecisions.length,
        allowedByFilterCount: acceptedFilterDecisions.filter((decision) => decision.ok === true).length,
        blockedByFilterCount: skippedFilterDecisions.filter((decision) => decision.ok !== true).length,
        filterReasons: countMapToList(filterReasons).map((entry) => ({
            reason: entry.value,
            count: entry.count
        })),
        roomMatches: {
            allow: createRoomMatchSummary(allowRoomRules),
            exclude: createRoomMatchSummary(excludeRoomRules)
        }
    };
}
