import {classifyBusEnvelope} from "./BusMessageClassifier";
import {
    createBusMessageCausalityKey,
    resolveBusMessageCausality
} from "./BusMessageCausality";
import {
    createBusMessageFilterDecision
} from "./BusMessageFilterDecision";
import {createBusMessageSemanticDecision} from "./BusMessageSemanticPolicy";
import {
    applyBusReplayRemap,
    createBusReplayRemapDiagnostics,
    hasBusReplayRemapRules,
    mergeBusReplayRemapConfig,
    normalizeBusReplayRemapConfig
} from "./BusReplayRemap";
import {createBusReplayFilterSummary} from "./BusReplayFilterDiagnostics";
import {applyReplayPolicyDefaults} from "./ReplayPolicyConfig";
import {resolveReplayContributionRegistry} from "./ReplayContributionRegistry";
import {collectBusCausalityCycles} from "./BusCausalityGraph";
import {
    applyBusCausalityPolicy,
    createBusCausalityPolicyState,
    mergeBusCausalityPolicyConfig,
    normalizeBusCausalityPolicy
} from "./BusCausalityPolicy";
import {createBusTraceDiagnostics} from "./BusTraceDiagnostics";
import {createBusRouteDiagnosticSummary} from "./BusMessageDiagnostics";
import {createBusReplayPreflightSummary} from "./BusReplayPreflightDiagnostics";

function cloneValue(value) {
    if (typeof value === "undefined") {
        return undefined;
    }

    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function cloneArray(values = []) {
    return Array.isArray(values) ? values.slice() : [];
}

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function normalizeInteger(value, fallback = 0) {
    return Number.isInteger(value) && value >= 0 ? value : fallback;
}

function hasOwnProperty(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function getBusReplayConfig(bus = null) {
    if (bus != null && typeof bus.getReplayConfig === "function") {
        let config = bus.getReplayConfig();
        return isPlainObject(config) ? config : null;
    }
    return null;
}

function mergeReplayOptions(bus = null, options = {}) {
    let base = getBusReplayConfig(bus);
    let merged = base != null
        ? {
            ...base
        }
        : {};

    if (isPlainObject(options)) {
        Object.assign(merged, options);
    }

    if (Array.isArray(options.allow) && options.allow.length > 0) {
        merged.allow = options.allow.slice();
    } else if (base != null && Array.isArray(base.allow) && base.allow.length > 0) {
        merged.allow = base.allow.slice();
    }

    if (Array.isArray(options.allowFamilies)) {
        merged.allowFamilies = options.allowFamilies.slice();
    } else if (base != null && Array.isArray(base.allowFamilies)) {
        merged.allowFamilies = base.allowFamilies.slice();
    }

    if (Array.isArray(options.allowRooms)) {
        merged.allowRooms = options.allowRooms.slice();
    } else if (base != null && Array.isArray(base.allowRooms)) {
        merged.allowRooms = base.allowRooms.slice();
    }

    if (Array.isArray(options.excludeNames)) {
        merged.excludeNames = options.excludeNames.slice();
    } else if (base != null && Array.isArray(base.excludeNames)) {
        merged.excludeNames = base.excludeNames.slice();
    }

    if (Array.isArray(options.excludeFamilies)) {
        merged.excludeFamilies = options.excludeFamilies.slice();
    } else if (base != null && Array.isArray(base.excludeFamilies)) {
        merged.excludeFamilies = base.excludeFamilies.slice();
    }

    if (Array.isArray(options.excludeRooms)) {
        merged.excludeRooms = options.excludeRooms.slice();
    } else if (base != null && Array.isArray(base.excludeRooms)) {
        merged.excludeRooms = base.excludeRooms.slice();
    }

    merged.remap = mergeBusReplayRemapConfig(
        base != null && isPlainObject(base.remap) ? base.remap : null,
        isPlainObject(options.remap) ? options.remap : null
    );
    merged.delayMs = normalizeInteger(merged.delayMs, 0);
    return merged;
}

function getReplayContributionRegistry(options = {}, bus = null) {
    if (options != null && typeof options === "object") {
        if (options.replayContributionRegistry != null) {
            return resolveReplayContributionRegistry(options.replayContributionRegistry);
        }
        if (Array.isArray(options.replayPolicyPacks)) {
            return resolveReplayContributionRegistry(options);
        }
    }

    if (bus != null && typeof bus.getReplayContributionRegistry === "function") {
        let registry = bus.getReplayContributionRegistry();
        if (registry != null) {
            return registry;
        }
    }

    return resolveReplayContributionRegistry(options);
}

function createReplayContext(bus = null, options = {}) {
    let resolvedOptions = mergeReplayOptions(bus, options);
    let registry = getReplayContributionRegistry(resolvedOptions, bus);
    let explicitCausalityPolicy = hasOwnProperty(resolvedOptions, "causalityPolicy")
        ? cloneValue(resolvedOptions.causalityPolicy)
        : undefined;
    let contributionPolicy = typeof registry.getReplayPolicyConfig === "function"
        ? registry.getReplayPolicyConfig({
            bus: bus,
            options: resolvedOptions
        })
        : null;
    let contributionCausalityPolicy = hasOwnProperty(contributionPolicy, "causalityPolicy")
        ? cloneValue(contributionPolicy.causalityPolicy)
        : undefined;

    resolvedOptions = applyReplayPolicyDefaults(resolvedOptions, contributionPolicy);
    if (typeof contributionCausalityPolicy !== "undefined") {
        resolvedOptions.policyPackCausalityPolicy = contributionCausalityPolicy;
    }
    if (typeof explicitCausalityPolicy !== "undefined") {
        resolvedOptions.causalityPolicy = explicitCausalityPolicy;
    }

    let contributionRemap = typeof registry.getReplayRemapConfig === "function"
        ? registry.getReplayRemapConfig({
            bus: bus,
            options: resolvedOptions
        })
        : null;

    resolvedOptions = {
        ...resolvedOptions,
        remap: mergeBusReplayRemapConfig(contributionRemap, resolvedOptions.remap)
    };

    return {
        options: resolvedOptions,
        registry: registry,
        contributionPolicy: contributionPolicy
    };
}

function getAllowlist(options = {}, registry = getReplayContributionRegistry(options)) {
    if (Array.isArray(options.allow) && options.allow.length > 0) {
        return new Set(options.allow);
    }
    if (registry != null && typeof registry.getDefaultMacroReplayAllowlist === "function") {
        return new Set(registry.getDefaultMacroReplayAllowlist({
            options: options
        }));
    }
    return new Set(registry.getDefaultMacroRecordAllowlist());
}

function getReplayPolicyPackIds(registry = null) {
    let packs = registry != null && typeof registry.getPolicyPacks === "function"
        ? registry.getPolicyPacks()
        : [];
    return packs.map((pack) => typeof pack.id === "string" && pack.id.length > 0
        ? pack.id
        : null
    ).filter(Boolean);
}

function createReplayFilterPolicyDiagnostics(options = {}) {
    return {
        allow: cloneArray(options.allow),
        allowFamilies: cloneArray(options.allowFamilies),
        allowRooms: cloneArray(options.allowRooms),
        excludeNames: cloneArray(options.excludeNames),
        excludeFamilies: cloneArray(options.excludeFamilies),
        excludeRooms: cloneArray(options.excludeRooms),
        includeTransient: options.includeTransient === true,
        delayMs: normalizeInteger(options.delayMs, 0)
    };
}

function createReplayRemapPolicyDiagnostics(remap = null) {
    let config = normalizeBusReplayRemapConfig(remap);
    let contextIds = Object.getOwnPropertyNames(config.contextIds);
    let instanceIds = Object.getOwnPropertyNames(config.instanceIds);

    return {
        active: hasBusReplayRemapRules(config),
        contextIdCount: contextIds.length,
        instanceIdCount: instanceIds.length,
        ruleCount: config.rules.length,
        global: {
            contextIds: config.contextIds,
            instanceIds: config.instanceIds
        },
        rules: config.rules.map((rule) => ({
            id: rule.id,
            match: cloneValue(rule.match),
            contextIdCount: Object.getOwnPropertyNames(rule.contextIds).length,
            instanceIdCount: Object.getOwnPropertyNames(rule.instanceIds).length,
            overrides: cloneArray(rule.overrides)
        }))
    };
}

export function createBusReplayPolicyDiagnostics(bus = null, options = {}) {
    let context = createReplayContext(bus, options);
    let resolvedOptions = context.options;
    let registry = context.registry;
    let allowlist = Array.from(getAllowlist(resolvedOptions, registry));
    let causalityPolicy = resolveReplayCausalityPolicyDescriptor(bus, resolvedOptions);

    return {
        policyPackIds: getReplayPolicyPackIds(registry),
        contributionPolicy: cloneValue(context.contributionPolicy),
        allowlist: allowlist,
        filter: createReplayFilterPolicyDiagnostics(resolvedOptions),
        remap: createReplayRemapPolicyDiagnostics(resolvedOptions.remap),
        causalityPolicy: cloneValue(causalityPolicy),
        options: {
            hasExplicitCausalityPolicy: hasOwnProperty(resolvedOptions, "causalityPolicy"),
            hasPolicyPackCausalityPolicy: hasOwnProperty(resolvedOptions, "policyPackCausalityPolicy")
        }
    };
}

function getConfiguredSet(options = {}, key) {
    let values = Array.isArray(options[key]) ? options[key] : [];
    return new Set(values.filter((value) => typeof value === "string" && value.length > 0));
}

function buildReplayMessage(item) {
    let raw = cloneValue(item.raw);
    let body = raw != null && raw.body != null && typeof raw.body === "object"
        ? raw.body
        : null;

    if (body != null) {
        if (item.family != null && typeof body.family !== "string") {
            body.family = item.family;
        }
        if (item.room != null && typeof body.room !== "string") {
            body.room = item.room;
        }
    }

    return raw;
}

function createReplaySkippedEntry({
    index,
    reason,
    normalizedName = null,
    classification = null,
    details = {}
}) {
    let entry = {
        index: index,
        reason: reason,
        normalizedName: normalizedName
    };

    if (classification != null && typeof classification.family === "string") {
        entry.family = classification.family;
    }
    if (classification != null && typeof classification.room === "string") {
        entry.room = classification.room;
    }

    return {
        ...entry,
        ...details
    };
}

function normalizeReplayRecords(records, options = {}, registry = getReplayContributionRegistry(options)) {
    let allowlist = getAllowlist(options, registry);
    let allowFamilies = getConfiguredSet(options, "allowFamilies");
    let allowRooms = getConfiguredSet(options, "allowRooms");
    let excludeNames = getConfiguredSet(options, "excludeNames");
    let excludeFamilies = getConfiguredSet(options, "excludeFamilies");
    let excludeRooms = getConfiguredSet(options, "excludeRooms");
    let items = Array.isArray(records) ? records : [];
    let plan = [];
    let skipped = [];
    let remap = normalizeBusReplayRemapConfig(options.remap);

    for (let i = 0; i < items.length; i++) {
        let item = items[i];
        let raw = item != null && typeof item === "object" ? item.raw : null;
        let normalizedName = item != null && typeof item === "object" ? item.normalizedName : null;
        let classification = item != null && typeof item === "object"
            ? {
                normalizedName: normalizedName,
                family: typeof item.family === "string" ? item.family : null,
                room: typeof item.room === "string" ? item.room : null
            }
            : null;

        if (item == null || item.phase !== "send" || raw == null || raw.head !== "job") {
            skipped.push(createReplaySkippedEntry({
                index: i,
                reason: "not-replay-envelope",
                normalizedName: normalizedName,
                classification: classification
            }));
            continue;
        }

        let classified = classifyBusEnvelope(raw);
        classification = {
            normalizedName: normalizedName != null ? normalizedName : classified.normalizedName,
            family: classification != null && classification.family != null ? classification.family : classified.family,
            room: classification != null && classification.room != null ? classification.room : classified.room,
            semanticKind: item != null && typeof item.semanticKind === "string" ? item.semanticKind : classified.semanticKind,
            transient: item != null && item.transient === true ? true : classified.transient
        };

        let semanticDecision = createBusMessageSemanticDecision(classification, {
            includeTransient: options.includeTransient === true
        });
        if (!semanticDecision.ok) {
            skipped.push(createReplaySkippedEntry({
                index: i,
                reason: semanticDecision.reason,
                normalizedName: normalizedName,
                classification: classification,
                details: {
                    semanticDecision: semanticDecision
                }
            }));
            continue;
        }

        let filterDecision = createBusMessageFilterDecision(classification, {
            allowlist,
            allowFamilies,
            allowRooms,
            excludeNames,
            excludeFamilies,
            excludeRooms,
            requirePositiveMatch: true
        });
        if (!filterDecision.ok) {
            skipped.push(createReplaySkippedEntry({
                index: i,
                reason: "not-allowlisted",
                normalizedName: normalizedName,
                classification: classification,
                details: {
                    filterDecision: filterDecision
                }
            }));
            continue;
        }

        let remapDecision = applyBusReplayRemap(cloneValue(raw), remap, classification);
        plan.push({
            index: i,
            normalizedName: normalizedName,
            family: classification.family,
            room: classification.room,
            filterDecision: filterDecision,
            causality: resolveBusMessageCausality(remapDecision.raw),
            causalityKey: createBusMessageCausalityKey(remapDecision.raw, classification),
            remap: remapDecision.applied,
            remapConflicts: remapDecision.conflicts,
            remapOverrides: remapDecision.overrides,
            matchedRuleIds: remapDecision.matchedRuleIds,
            raw: remapDecision.raw
        });
    }

    return {
        plan: plan,
        skipped: skipped
    };
}

function createCausalityWarning(code, item, details = {}) {
    return {
        code: code,
        index: item.index,
        normalizedName: item.normalizedName,
        family: item.family,
        room: item.room,
        causality: cloneValue(item.causality),
        ...details
    };
}

function resolveCausalityWarningValue(warning = null, key) {
    let source = isPlainObject(warning) ? warning : {};
    if (typeof source[key] === "string" && source[key].length > 0) {
        return source[key];
    }
    let causality = isPlainObject(source.causality) ? source.causality : {};
    return typeof causality[key] === "string" && causality[key].length > 0
        ? causality[key]
        : null;
}

function createCausalityWarningKey(warning = null) {
    let source = isPlainObject(warning) ? warning : {};
    return [
        resolveString(source.code),
        Number.isInteger(source.index) ? String(source.index) : "",
        resolveCausalityWarningValue(source, "messageId") || "",
        resolveCausalityWarningValue(source, "causationId") || ""
    ].join("\u0000");
}

function appendUniqueWarningValue(target, value) {
    if (typeof value !== "string" || value.length === 0 || target.indexOf(value) !== -1) {
        return;
    }
    target.push(value);
}

function createReplayWarningSummary(warnings = []) {
    let items = Array.isArray(warnings) ? warnings : [];
    let reasons = new Map();
    let indexes = [];
    let correlationIds = [];
    let messageIds = [];
    let causationIds = [];
    let cycleMessageIds = [];
    let count = 0;

    for (let i = 0; i < items.length; i++) {
        let warning = isPlainObject(items[i]) ? items[i] : null;
        if (warning == null) {
            continue;
        }

        count++;
        let code = resolveString(warning.code);
        if (code != null) {
            reasons.set(code, (reasons.get(code) || 0) + 1);
        }
        if (Number.isInteger(warning.index) && indexes.indexOf(warning.index) === -1) {
            indexes.push(warning.index);
        }
        appendUniqueWarningValue(correlationIds, resolveCausalityWarningValue(warning, "correlationId"));
        appendUniqueWarningValue(messageIds, resolveCausalityWarningValue(warning, "messageId"));
        appendUniqueWarningValue(causationIds, resolveCausalityWarningValue(warning, "causationId"));

        let warningCycleIds = Array.isArray(warning.cycleMessageIds) ? warning.cycleMessageIds : [];
        for (let j = 0; j < warningCycleIds.length; j++) {
            appendUniqueWarningValue(cycleMessageIds, resolveString(warningCycleIds[j]));
        }
    }

    indexes.sort((first, second) => first - second);
    return {
        count: count,
        reasons: Array.from(reasons.entries()).map(([reason, count]) => ({
            reason: reason,
            count: count
        })).sort((first, second) => first.reason.localeCompare(second.reason)),
        indexes: indexes,
        correlationIds: correlationIds,
        messageIds: messageIds,
        causationIds: causationIds,
        cycleMessageIds: cycleMessageIds
    };
}

function collectCausalityWarnings(plan = []) {
    let warnings = [];
    let seenKeys = new Map();
    let seenMessageIds = new Map();
    let itemsByIndex = new Map();

    for (let i = 0; i < plan.length; i++) {
        let item = plan[i];
        if (item != null && Number.isInteger(item.index)) {
            itemsByIndex.set(item.index, item);
        }
        let causality = item != null ? item.causality : null;
        let causalityKey = item != null ? item.causalityKey : null;
        if (causality == null) {
            continue;
        }

        if (typeof causality.causationId === "string"
            && causality.causationId.length > 0
            && !(typeof causality.correlationId === "string" && causality.correlationId.length > 0)) {
            warnings.push(createCausalityWarning("causation-without-correlation", item));
        }

        if (typeof causality.messageId === "string"
            && causality.messageId.length > 0
            && causality.messageId === causality.causationId) {
            warnings.push(createCausalityWarning("self-causation", item));
        }

        if (typeof causality.messageId === "string" && causality.messageId.length > 0) {
            if (seenMessageIds.has(causality.messageId)) {
                warnings.push(createCausalityWarning("repeated-message-id", item, {
                    firstIndex: seenMessageIds.get(causality.messageId),
                    messageId: causality.messageId
                }));
            } else {
                seenMessageIds.set(causality.messageId, item.index);
            }
        }

        if (typeof causalityKey === "string" && causalityKey.length > 0) {
            if (seenKeys.has(causalityKey)) {
                warnings.push(createCausalityWarning("repeated-causality-key", item, {
                    firstIndex: seenKeys.get(causalityKey),
                    causalityKey: causalityKey
                }));
            } else {
                seenKeys.set(causalityKey, item.index);
            }
        }
    }

    let cycles = collectBusCausalityCycles(plan.map((item) => {
        let causality = item != null ? item.causality : null;
        return {
            index: item != null ? item.index : null,
            messageId: causality != null ? causality.messageId : null,
            causationId: causality != null ? causality.causationId : null
        };
    }));
    for (let i = 0; i < cycles.length; i++) {
        let cycle = cycles[i];
        let item = itemsByIndex.get(cycle.index) || plan[0];
        warnings.push(createCausalityWarning("causality-cycle", item, cycle));
    }

    return warnings;
}

function resolveReplayCausalityPolicyDescriptor(bus = null, options = {}) {
    let runtimePolicy = bus != null && typeof bus.getCausalityPolicy === "function"
        ? bus.getCausalityPolicy()
        : null;
    let hasPolicyPack = hasOwnProperty(options, "policyPackCausalityPolicy");
    let hasExplicit = hasOwnProperty(options, "causalityPolicy");
    let policy = runtimePolicy;

    if (hasPolicyPack) {
        policy = mergeBusCausalityPolicyConfig(policy, options.policyPackCausalityPolicy, {
            blockGraphWarnings: "merge",
            blockReplayWarnings: "merge"
        });
    }
    if (hasExplicit) {
        policy = mergeBusCausalityPolicyConfig(policy, options.causalityPolicy, {
            blockGraphWarnings: "replace"
        });
    }

    return {
        policy: policy,
        sources: {
            runtime: runtimePolicy != null,
            policyPack: hasPolicyPack,
            explicit: hasExplicit
        }
    };
}

function collectCausalityPolicyErrors(plan = [], bus = null, options = {}, policyDescriptor = null) {
    policyDescriptor = policyDescriptor != null
        ? policyDescriptor
        : resolveReplayCausalityPolicyDescriptor(bus, options);
    let policy = policyDescriptor.policy;
    if (policy == null) {
        return [];
    }

    let normalizedPolicy = normalizeBusCausalityPolicy(policy);
    let state = createBusCausalityPolicyState();
    let errors = [];
    let graphPolicyErrorKeys = new Set();
    for (let i = 0; i < plan.length; i++) {
        let item = plan[i];
        let decision = applyBusCausalityPolicy(buildReplayMessage(item), state, policy);
        if (!decision.ok) {
            let count = normalizeInteger(decision.count, 0);
            let limit = normalizeInteger(decision.limit, 0);
            let error = {
                index: item.index,
                normalizedName: item.normalizedName,
                family: item.family,
                room: item.room,
                reason: decision.reason,
                correlationId: decision.correlationId,
                signature: decision.signature,
                signatureDescriptor: cloneValue(decision.signatureDescriptor),
                count: count,
                limit: limit,
                remaining: Math.max(limit - count, 0),
                overLimit: count > limit,
                overLimitBy: Math.max(count - limit, 0),
                policySources: policyDescriptor.sources,
                decision: decision
            };
            if (Array.isArray(decision.blockedGraphWarnings)) {
                error.blockedGraphWarnings = cloneValue(decision.blockedGraphWarnings);
                for (let j = 0; j < decision.blockedGraphWarnings.length; j++) {
                    graphPolicyErrorKeys.add(createCausalityWarningKey(decision.blockedGraphWarnings[j]));
                }
            }
            if (decision.blockedGraphWarningSummary != null) {
                error.blockedGraphWarningSummary = cloneValue(decision.blockedGraphWarningSummary);
            }
            if (decision.causalityGraph != null) {
                error.causalityGraph = cloneValue(decision.causalityGraph);
            }
            errors.push(error);
        }
    }
    if (normalizedPolicy.mode !== "off" && Array.isArray(normalizedPolicy.blockReplayWarnings)) {
        let blockedCodes = normalizedPolicy.blockReplayWarnings;
        let warnings = collectCausalityWarnings(plan);
        for (let i = 0; i < warnings.length; i++) {
            let warning = warnings[i];
            let code = warning != null ? warning.code : null;
            if (blockedCodes.indexOf(code) === -1) {
                continue;
            }
            if (graphPolicyErrorKeys.has(createCausalityWarningKey(warning))) {
                continue;
            }

            let blockedReplayWarnings = [cloneValue(warning)];
            let blockedReplayWarningSummary = createReplayWarningSummary(blockedReplayWarnings);
            errors.push({
                index: warning.index,
                normalizedName: warning.normalizedName,
                family: warning.family,
                room: warning.room,
                reason: "causality-replay-warning",
                correlationId: resolveCausalityWarningValue(warning, "correlationId"),
                warningCode: code,
                blockedReplayWarnings: blockedReplayWarnings,
                blockedReplayWarningSummary: blockedReplayWarningSummary,
                policySources: policyDescriptor.sources,
                decision: {
                    ok: false,
                    reason: "causality-replay-warning",
                    warningCode: code,
                    blockedReplayWarnings: blockedReplayWarnings,
                    blockedReplayWarningSummary: blockedReplayWarningSummary
                }
            });
        }
    }
    return errors;
}

function resolveReplayRouteDiagnostics(messageRouter, raw) {
    if (messageRouter == null || typeof messageRouter.getRouteDiagnostics !== "function") {
        return {
            available: false,
            route: null,
            error: null
        };
    }

    try {
        return {
            available: true,
            route: messageRouter.getRouteDiagnostics(raw.body),
            error: null
        };
    } catch (error) {
        return {
            available: false,
            route: null,
            error: String(error.message || error)
        };
    }
}

function createReplayRouteDiagnosticsEntry(messageRouter, item, raw, error = null) {
    let diagnostics = resolveReplayRouteDiagnostics(messageRouter, raw);

    let entry = {
        index: item.index,
        normalizedName: item.normalizedName,
        family: item.family,
        room: item.room,
        routeDiagnosticsAvailable: diagnostics.available,
        route: diagnostics.route,
        routeSummary: createBusRouteDiagnosticSummary(diagnostics.route)
    };

    if (diagnostics.error != null) {
        entry.routeDiagnosticsError = diagnostics.error;
    }
    if (error != null) {
        entry.error = String(error.message || error);
    }

    return entry;
}

function createBusReplayPreflightFromContext(bus, records, context) {
    let resolvedOptions = context.options;
    let sender = bus != null && typeof bus.getSender === "function" ? bus.getSender() : null;
    let messageRouter = bus != null && typeof bus.getMessageRouter === "function"
        ? bus.getMessageRouter()
        : null;
    let registry = context.registry;
    let normalized = normalizeReplayRecords(records, resolvedOptions, registry);
    let validationSession = registry.createReplayValidationSession({
        bus: bus,
        options: resolvedOptions
    });
    let missingHandlers = [];
    let traceDiagnostics = createBusTraceDiagnostics(normalized.plan);
    let causalityWarnings = collectCausalityWarnings(normalized.plan);
    let causalityPolicy = resolveReplayCausalityPolicyDescriptor(bus, resolvedOptions);
    let causalityPolicyErrors = collectCausalityPolicyErrors(normalized.plan, bus, resolvedOptions, causalityPolicy);
    let remapDiagnostics = createBusReplayRemapDiagnostics(normalized.plan, resolvedOptions.remap);
    let remapPolicyErrors = remapDiagnostics.conflicts;
    let filterSummary = createBusReplayFilterSummary({
        totalCount: Array.isArray(records) ? records.length : 0,
        plan: normalized.plan,
        skipped: normalized.skipped
    });

    let routeDiagnostics = [];
    if (messageRouter != null) {
        for (let i = 0; i < normalized.plan.length; i++) {
            let item = normalized.plan[i];
            let raw = buildReplayMessage(item);
            try {
                messageRouter.assertRoute(raw.body);
                routeDiagnostics.push(createReplayRouteDiagnosticsEntry(messageRouter, item, raw));
            } catch (error) {
                routeDiagnostics.push(createReplayRouteDiagnosticsEntry(messageRouter, item, raw, error));
                missingHandlers.push({
                    index: item.index,
                    normalizedName: item.normalizedName,
                    error: String(error.message || error)
                });
            }
        }
    }

    let validationErrors = [];
    for (let i = 0; i < normalized.plan.length; i++) {
        let item = normalized.plan[i];
        let error = validationSession.validate(item);
        if (error != null) {
            validationErrors.push({
                index: item.index,
                normalizedName: item.normalizedName,
                error: error
            });
        }
        validationSession.consume(item);
    }

    let preflight = {
        senderAvailable: sender != null,
        messageRouterAvailable: messageRouter != null,
        replayableCount: normalized.plan.length,
        skipped: normalized.skipped,
        filterSummary: filterSummary,
        routeDiagnostics: routeDiagnostics,
        missingHandlers: missingHandlers,
        validationErrors: validationErrors,
        traceDiagnostics: traceDiagnostics,
        causalityWarnings: causalityWarnings,
        causalityPolicy: causalityPolicy,
        causalityPolicyErrors: causalityPolicyErrors,
        remapPolicyErrors: remapPolicyErrors,
        remapDiagnostics: remapDiagnostics,
        ok: sender != null &&
            messageRouter != null &&
            normalized.plan.length > 0 &&
            missingHandlers.length === 0 &&
            validationErrors.length === 0 &&
            causalityPolicyErrors.length === 0 &&
            remapPolicyErrors.length === 0
    };
    preflight.summary = createBusReplayPreflightSummary(preflight);
    return preflight;
}

export function createBusReplayPreflight(bus, records, options = {}) {
    return createBusReplayPreflightFromContext(bus, records, createReplayContext(bus, options));
}

export async function replayBusRecords(bus, records, options = {}) {
    let context = createReplayContext(bus, options);
    let resolvedOptions = context.options;
    let sender = bus != null && typeof bus.getSender === "function" ? bus.getSender() : null;
    let registry = context.registry;
    let normalized = normalizeReplayRecords(records, resolvedOptions, registry);
    let preflight = createBusReplayPreflightFromContext(bus, records, context);
    let runtimeSession = registry.createReplayRuntimeSession({
        bus: bus,
        options: resolvedOptions
    });

    if (!preflight.ok) {
        return {
            preflight: preflight,
            replayedCount: 0,
            replayedNames: [],
            ok: false
        };
    }

    let delayMs = resolvedOptions.delayMs;
    let replayedNames = [];

    for (let i = 0; i < normalized.plan.length; i++) {
        let item = normalized.plan[i];
        let beforeSnapshots = runtimeSession.snapshot();
        let raw = buildReplayMessage(item);
        let envelopeContexts = runtimeSession.prepareEnvelope(item, raw);

        sender.sendMessage(raw);
        await runtimeSession.waitForEffect(item, beforeSnapshots, envelopeContexts);
        runtimeSession.consume(item, envelopeContexts);
        replayedNames.push(item.normalizedName);

        if (delayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
    }

    return {
        preflight: preflight,
        replayedCount: replayedNames.length,
        replayedNames: replayedNames,
        ok: true
    };
}
