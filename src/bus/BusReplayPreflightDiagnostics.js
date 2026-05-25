import {createBusRoomCoverage} from "./BusRoomCoverageDiagnostics";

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

function appendUnique(target, value) {
    if (value == null || target.indexOf(value) !== -1) {
        return;
    }

    target.push(value);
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

function createRoomCoverageSummary(routeDiagnostics = [], skipped = []) {
    return {
        replayable: createBusRoomCoverage(routeDiagnostics),
        skipped: createBusRoomCoverage(skipped)
    };
}

function resolvePolicyErrorDecision(error = null) {
    let item = resolveObject(error);
    return item != null ? resolveObject(item.decision) : null;
}

function resolvePolicyErrorString(error = null, key) {
    let item = resolveObject(error);
    let decision = resolvePolicyErrorDecision(error);
    return resolveString(item != null ? item[key] : null)
        || resolveString(decision != null ? decision[key] : null);
}

function resolvePolicyErrorCount(error = null, key) {
    let item = resolveObject(error);
    let decision = resolvePolicyErrorDecision(error);
    return resolveCount(item != null ? item[key] : null, resolveCount(decision != null ? decision[key] : null, 0));
}

function createCausalityTraceSummary(traceDiagnostics = null) {
    let trace = resolveObject(traceDiagnostics);
    let summary = resolveObject(trace != null ? trace.summary : null);
    return {
        totalRecords: resolveCount(summary != null ? summary.totalRecords : null, 0),
        traced: resolveCount(summary != null ? summary.traced : null, 0),
        untraced: resolveCount(summary != null ? summary.untraced : null, 0),
        chainCount: resolveCount(summary != null ? summary.chainCount : null, 0),
        uncorrelated: resolveCount(summary != null ? summary.uncorrelated : null, 0),
        warningCount: resolveCount(summary != null ? summary.warnings : null, 0),
        cycleCount: resolveCount(summary != null ? summary.cycleCount : null, 0),
        orphanCount: resolveCount(summary != null ? summary.orphanCount : null, 0),
        duplicateMessageIdCount: resolveCount(summary != null ? summary.duplicateMessageIdCount : null, 0),
        repeatedSignatureCount: resolveCount(summary != null ? summary.repeatedSignatureCount : null, 0),
        repeatedSignatures: resolveArray(summary != null ? summary.repeatedSignatures : null).slice(),
        warningGroups: resolveArray(summary != null ? summary.warningGroups : null).slice()
    };
}

function createCausalityWarningGroups(warnings = []) {
    let items = resolveArray(warnings);
    let groups = new Map();

    for (let i = 0; i < items.length; i++) {
        let warning = resolveObject(items[i]);
        let reason = resolveString(warning != null ? warning.code : null);
        if (reason == null) {
            continue;
        }

        let group = groups.get(reason);
        if (group == null) {
            group = {
                reason: reason,
                count: 0,
                indexes: [],
                normalizedNames: [],
                correlationIds: [],
                messageIds: [],
                causationIds: []
            };
            groups.set(reason, group);
        }

        group.count++;
        if (warning != null && Number.isInteger(warning.index)) {
            group.indexes.push(warning.index);
        }
        appendUnique(group.normalizedNames, resolveString(warning != null ? warning.normalizedName : null));

        let causality = resolveObject(warning != null ? warning.causality : null);
        appendUnique(group.correlationIds, resolveString(causality != null ? causality.correlationId : null));
        appendUnique(group.messageIds, resolveString(causality != null ? causality.messageId : null));
        appendUnique(group.causationIds, resolveString(causality != null ? causality.causationId : null));

        let cycleMessageIds = resolveArray(warning != null ? warning.cycleMessageIds : null);
        for (let j = 0; j < cycleMessageIds.length; j++) {
            appendUnique(group.messageIds, resolveString(cycleMessageIds[j]));
        }
    }

    return Array.from(groups.values())
        .sort((first, second) => {
            if (first.count !== second.count) {
                return second.count - first.count;
            }
            return first.reason.localeCompare(second.reason);
        });
}

function createPolicyErrorSignatureSummary(errors = []) {
    let items = resolveArray(errors);
    let signatures = new Map();

    for (let i = 0; i < items.length; i++) {
        let error = resolveObject(items[i]);
        let signature = resolvePolicyErrorString(error, "signature");
        if (signature == null) {
            continue;
        }

        let entry = signatures.get(signature);
        if (entry == null) {
            let decision = resolvePolicyErrorDecision(error);
            entry = {
                signature: signature,
                signatureDescriptor: error != null && error.signatureDescriptor != null
                    ? error.signatureDescriptor
                    : decision != null ? decision.signatureDescriptor : null,
                count: 0,
                indexes: [],
                correlationIds: [],
                limit: resolvePolicyErrorCount(error, "limit"),
                observedCount: 0
            };
            signatures.set(signature, entry);
        }

        entry.count++;
        if (error != null && Number.isInteger(error.index)) {
            entry.indexes.push(error.index);
        }
        appendUnique(entry.correlationIds, resolvePolicyErrorString(error, "correlationId"));
        let observedCount = resolvePolicyErrorCount(error, "count");
        entry.observedCount = Math.max(entry.observedCount, observedCount);
        if (entry.limit === 0) {
            entry.limit = resolvePolicyErrorCount(error, "limit");
        }
    }

    return Array.from(signatures.values())
        .map((entry) => ({
            ...entry,
            remaining: Math.max(entry.limit - entry.observedCount, 0),
            overLimit: entry.limit > 0 && entry.observedCount > entry.limit,
            overLimitBy: Math.max(entry.observedCount - entry.limit, 0)
        }))
        .sort((first, second) => {
            if (first.count !== second.count) {
                return second.count - first.count;
            }
            return first.signature.localeCompare(second.signature);
        });
}

function createPolicyErrorLimitStateSummary(errors = []) {
    let items = resolveArray(errors);
    let maxObservedCount = 0;
    let maxLimit = 0;
    let maxOverLimitBy = 0;
    let overLimitCount = 0;
    let atLimitBeforeViolationCount = 0;

    for (let i = 0; i < items.length; i++) {
        let count = resolvePolicyErrorCount(items[i], "count");
        let limit = resolvePolicyErrorCount(items[i], "limit");
        let overLimitBy = Math.max(count - limit, 0);

        maxObservedCount = Math.max(maxObservedCount, count);
        maxLimit = Math.max(maxLimit, limit);
        maxOverLimitBy = Math.max(maxOverLimitBy, overLimitBy);
        if (count > limit) {
            overLimitCount++;
        }
        if (limit > 0 && count - 1 >= limit) {
            atLimitBeforeViolationCount++;
        }
    }

    return {
        errorCount: items.length,
        overLimitCount: overLimitCount,
        atLimitBeforeViolationCount: atLimitBeforeViolationCount,
        maxObservedCount: maxObservedCount,
        maxLimit: maxLimit,
        maxOverLimitBy: maxOverLimitBy
    };
}

function createPolicyErrorGraphWarningSummary(errors = []) {
    let items = resolveArray(errors);
    let reasons = new Map();
    let indexes = [];
    let correlationIds = [];
    let messageIds = [];
    let causationIds = [];
    let cycleMessageIds = [];
    let count = 0;

    for (let i = 0; i < items.length; i++) {
        let error = resolveObject(items[i]);
        let warnings = resolveArray(error != null ? error.blockedGraphWarnings : null);
        for (let j = 0; j < warnings.length; j++) {
            let warning = resolveObject(warnings[j]);
            if (warning == null) {
                continue;
            }

            count++;
            incrementCount(reasons, resolveString(warning.code));
            if (Number.isInteger(warning.index) && indexes.indexOf(warning.index) === -1) {
                indexes.push(warning.index);
            }
            appendUnique(correlationIds, resolveString(error != null ? error.correlationId : null));
            appendUnique(messageIds, resolveString(warning.messageId));
            appendUnique(causationIds, resolveString(warning.causationId));

            let warningCycleIds = resolveArray(warning.cycleMessageIds);
            for (let k = 0; k < warningCycleIds.length; k++) {
                appendUnique(cycleMessageIds, resolveString(warningCycleIds[k]));
            }
        }
    }

    indexes.sort((first, second) => first - second);
    return {
        count: count,
        reasons: countMapToList(reasons, "reason"),
        indexes: indexes,
        correlationIds: correlationIds,
        messageIds: messageIds,
        causationIds: causationIds,
        cycleMessageIds: cycleMessageIds
    };
}

function resolveWarningValue(warning = null, key) {
    let source = resolveObject(warning);
    if (source != null && resolveString(source[key]) != null) {
        return resolveString(source[key]);
    }
    let causality = resolveObject(source != null ? source.causality : null);
    return resolveString(causality != null ? causality[key] : null);
}

function createPolicyErrorReplayWarningSummary(errors = []) {
    let items = resolveArray(errors);
    let reasons = new Map();
    let indexes = [];
    let correlationIds = [];
    let messageIds = [];
    let causationIds = [];
    let cycleMessageIds = [];
    let count = 0;

    for (let i = 0; i < items.length; i++) {
        let error = resolveObject(items[i]);
        let warnings = resolveArray(error != null ? error.blockedReplayWarnings : null);
        for (let j = 0; j < warnings.length; j++) {
            let warning = resolveObject(warnings[j]);
            if (warning == null) {
                continue;
            }

            count++;
            incrementCount(reasons, resolveString(warning.code));
            if (Number.isInteger(warning.index) && indexes.indexOf(warning.index) === -1) {
                indexes.push(warning.index);
            }
            appendUnique(correlationIds, resolveWarningValue(warning, "correlationId"));
            appendUnique(messageIds, resolveWarningValue(warning, "messageId"));
            appendUnique(causationIds, resolveWarningValue(warning, "causationId"));

            let warningCycleIds = resolveArray(warning.cycleMessageIds);
            for (let k = 0; k < warningCycleIds.length; k++) {
                appendUnique(cycleMessageIds, resolveString(warningCycleIds[k]));
            }
        }
    }

    indexes.sort((first, second) => first - second);
    return {
        count: count,
        reasons: countMapToList(reasons, "reason"),
        indexes: indexes,
        correlationIds: correlationIds,
        messageIds: messageIds,
        causationIds: causationIds,
        cycleMessageIds: cycleMessageIds
    };
}

function createCausalityPolicySourceSummary(causalityPolicy = null) {
    let descriptor = resolveObject(causalityPolicy);
    let sources = resolveObject(descriptor != null ? descriptor.sources : null);
    let policy = resolveObject(descriptor != null ? descriptor.policy : null);

    let summary = {
        runtime: sources != null && sources.runtime === true,
        policyPack: sources != null && sources.policyPack === true,
        explicit: sources != null && sources.explicit === true,
        blockGraphWarnings: Array.isArray(policy != null ? policy.blockGraphWarnings : null)
            ? policy.blockGraphWarnings.slice()
            : []
    };
    if (Array.isArray(policy != null ? policy.blockReplayWarnings : null)) {
        summary.blockReplayWarnings = policy.blockReplayWarnings.slice();
    }
    return summary;
}

function createCausalitySummary(
    causalityWarnings = [],
    causalityPolicyErrors = [],
    traceDiagnostics = null,
    causalityPolicy = null
) {
    let replayWarningSummary = createPolicyErrorReplayWarningSummary(causalityPolicyErrors);
    let summary = {
        warningCount: causalityWarnings.length,
        warningReasons: countBy(causalityWarnings, "reason", (item) => item != null ? item.code : null),
        warningGroups: createCausalityWarningGroups(causalityWarnings),
        policyErrorCount: causalityPolicyErrors.length,
        policyErrorReasons: countBy(causalityPolicyErrors, "reason", (item) => item != null ? item.reason : null),
        policyErrorCorrelations: countBy(
            causalityPolicyErrors,
            "correlationId",
            (item) => resolvePolicyErrorString(item, "correlationId")
        ),
        policyErrorLimitState: createPolicyErrorLimitStateSummary(causalityPolicyErrors),
        policyErrorSignatures: createPolicyErrorSignatureSummary(causalityPolicyErrors),
        policyErrorGraphWarnings: createPolicyErrorGraphWarningSummary(causalityPolicyErrors),
        policySources: createCausalityPolicySourceSummary(causalityPolicy),
        trace: createCausalityTraceSummary(traceDiagnostics)
    };
    if (replayWarningSummary.count > 0) {
        summary.policyErrorReplayWarnings = replayWarningSummary;
    }
    return summary;
}

function countReplayRouteDiagnostics(routeDiagnostics = []) {
    let routeFoundCount = 0;
    let routeMissingCount = 0;
    let ownerRouteCount = 0;
    let ownerTargetResolvedCount = 0;
    let ownerTargetUnresolvedCount = 0;
    let fanOutRouteCount = 0;
    let unknownRouteCount = 0;
    let routeUnavailableCount = 0;
    let fallbackRouteCount = 0;
    let familyFallbackRouteCount = 0;
    let roomFallbackRouteCount = 0;
    let routeErrorCount = 0;
    let routeDiagnosticsErrorCount = 0;
    let routeTypeCounts = new Map();
    let ownerTargetErrors = new Map();

    for (let i = 0; i < routeDiagnostics.length; i++) {
        let entry = resolveObject(routeDiagnostics[i]);
        let summary = entry != null ? resolveObject(entry.routeSummary) : null;
        let routeType = summary != null ? resolveString(summary.routeType) : null;
        let ownerRouting = summary != null ? resolveObject(summary.ownerRouting) : null;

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
            if (ownerRouting != null) {
                if (ownerRouting.targetResolved === true) {
                    ownerTargetResolvedCount++;
                } else {
                    ownerTargetUnresolvedCount++;
                    incrementCount(ownerTargetErrors, resolveString(ownerRouting.error) || "owner-target-unresolved");
                }
            }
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
        ownerTargetResolvedCount: ownerTargetResolvedCount,
        ownerTargetUnresolvedCount: ownerTargetUnresolvedCount,
        ownerTargetErrors: countMapToList(ownerTargetErrors, "reason"),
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

function countRulesWithPositiveCount(rules = [], key) {
    return rules.filter((rule) => {
        let item = resolveObject(rule);
        return resolveCount(item != null ? item[key] : null, 0) > 0;
    }).length;
}

function createRemapSummary(source = null) {
    let remapDiagnostics = resolveObject(source);
    let rules = resolveArray(remapDiagnostics != null ? remapDiagnostics.rules : null);
    let applications = resolveArray(remapDiagnostics != null ? remapDiagnostics.applications : null);
    let conflicts = resolveArray(remapDiagnostics != null ? remapDiagnostics.conflicts : null);
    let overrides = resolveArray(remapDiagnostics != null ? remapDiagnostics.overrides : null);
    let warnings = resolveArray(remapDiagnostics != null ? remapDiagnostics.warnings : null);
    let unusedMappings = resolveArray(remapDiagnostics != null ? remapDiagnostics.unusedMappings : null);
    let unusedRules = resolveArray(remapDiagnostics != null ? remapDiagnostics.unusedRules : null);
    let roomMatches = resolveObject(remapDiagnostics != null ? remapDiagnostics.roomMatches : null);

    return {
        active: remapDiagnostics != null && remapDiagnostics.active === true,
        ruleCount: rules.length,
        matchedRuleCount: countRulesWithPositiveCount(rules, "matchedCount"),
        appliedRuleCount: countRulesWithPositiveCount(rules, "appliedCount"),
        applicationCount: applications.length,
        conflictCount: conflicts.length,
        conflictReasons: countBy(conflicts, "reason", (item) => item != null ? item.code : null),
        overrideCount: overrides.length,
        unusedMappingCount: unusedMappings.length,
        unusedRuleCount: unusedRules.length,
        warningCount: warnings.length,
        warningReasons: countBy(warnings, "reason", (item) => item != null ? item.code : null),
        roomMatches: roomMatches != null
            ? roomMatches
            : {
                count: 0,
                rules: []
            }
    };
}

export function createBusReplayPreflightSummary(preflight = null) {
    let source = resolveObject(preflight);
    let skipped = resolveArray(source != null ? source.skipped : null);
    let missingHandlers = resolveArray(source != null ? source.missingHandlers : null);
    let validationErrors = resolveArray(source != null ? source.validationErrors : null);
    let causalityPolicyErrors = resolveArray(source != null ? source.causalityPolicyErrors : null);
    let remapPolicyErrors = resolveArray(source != null ? source.remapPolicyErrors : null);
    let causalityWarnings = resolveArray(source != null ? source.causalityWarnings : null);
    let causalityPolicy = resolveObject(source != null ? source.causalityPolicy : null);
    let traceDiagnostics = resolveObject(source != null ? source.traceDiagnostics : null);
    let routeDiagnostics = resolveArray(source != null ? source.routeDiagnostics : null);
    let filterSummary = resolveObject(source != null ? source.filterSummary : null);
    let remapDiagnostics = resolveObject(source != null ? source.remapDiagnostics : null);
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
    pushBlockingReason(blockingReasons, "remap-policy-error", remapPolicyErrors.length);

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
        remapPolicyErrorCount: remapPolicyErrors.length,
        causalityPolicyReasons: countBy(causalityPolicyErrors, "reason", (item) => item != null ? item.reason : null),
        remapPolicyReasons: countBy(remapPolicyErrors, "reason", (item) => item != null ? item.code : null),
        causalityWarningCount: causalityWarnings.length,
        causalityWarningReasons: countBy(causalityWarnings, "reason", (item) => item != null ? item.code : null),
        causality: createCausalitySummary(
            causalityWarnings,
            causalityPolicyErrors,
            traceDiagnostics,
            causalityPolicy
        ),
        remap: createRemapSummary(remapDiagnostics),
        rooms: createRoomCoverageSummary(routeDiagnostics, skipped),
        filter: createFilterSummary(filterSummary, skipped),
        route: countReplayRouteDiagnostics(routeDiagnostics)
    };
}
