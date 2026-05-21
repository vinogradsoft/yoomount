import {classifyBusEnvelope} from "./BusMessageClassifier";
import {
    createBusMessageCausalityKey,
    resolveBusMessageCausality
} from "./BusMessageCausality";
import {resolveReplayContributionRegistry} from "./ReplayContributionRegistry";
import {matchesRoomSet} from "./RoomPath";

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

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function normalizeInteger(value, fallback = 0) {
    return Number.isInteger(value) && value >= 0 ? value : fallback;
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

function getAllowlist(options = {}, registry = getReplayContributionRegistry(options)) {
    if (Array.isArray(options.allow) && options.allow.length > 0) {
        return new Set(options.allow);
    }
    return new Set(registry.getDefaultMacroRecordAllowlist());
}

function getConfiguredSet(options = {}, key) {
    let values = Array.isArray(options[key]) ? options[key] : [];
    return new Set(values.filter((value) => typeof value === "string" && value.length > 0));
}

function passesReplayFilters(classification, {
    allowlist = null,
    allowFamilies = null,
    allowRooms = null,
    excludeNames = null,
    excludeFamilies = null,
    excludeRooms = null,
    requirePositiveMatch = false
} = {}) {
    let matchedPositive = requirePositiveMatch !== true;

    if (allowlist instanceof Set && allowlist.size > 0) {
        if (!allowlist.has(classification.normalizedName)) {
            return false;
        }
        matchedPositive = true;
    }

    if (allowFamilies instanceof Set && allowFamilies.size > 0) {
        if (!allowFamilies.has(classification.family)) {
            return false;
        }
        matchedPositive = true;
    }

    if (allowRooms instanceof Set && allowRooms.size > 0) {
        if (!matchesRoomSet(classification.room, allowRooms)) {
            return false;
        }
        matchedPositive = true;
    }

    if (excludeNames instanceof Set && excludeNames.has(classification.normalizedName)) {
        return false;
    }

    if (excludeFamilies instanceof Set && excludeFamilies.has(classification.family)) {
        return false;
    }

    if (matchesRoomSet(classification.room, excludeRooms)) {
        return false;
    }

    return matchedPositive;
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
            skipped.push({
                index: i,
                reason: "not-replay-envelope",
                normalizedName: normalizedName
            });
            continue;
        }

        if (classification == null || classification.family == null) {
            let classified = classifyBusEnvelope(raw);
            classification = {
                normalizedName: normalizedName != null ? normalizedName : classified.normalizedName,
                family: classified.family,
                room: classified.room
            };
        }

        if (!passesReplayFilters(classification, {
            allowlist,
            allowFamilies,
            allowRooms,
            excludeNames,
            excludeFamilies,
            excludeRooms,
            requirePositiveMatch: true
        })) {
            skipped.push({
                index: i,
                reason: "not-allowlisted",
                normalizedName: normalizedName
            });
            continue;
        }

        plan.push({
            index: i,
            normalizedName: normalizedName,
            family: classification.family,
            room: classification.room,
            causality: resolveBusMessageCausality(raw),
            causalityKey: createBusMessageCausalityKey(raw, classification),
            raw: cloneValue(raw)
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

function collectCausalityWarnings(plan = []) {
    let warnings = [];
    let seenKeys = new Map();
    let seenMessageIds = new Map();

    for (let i = 0; i < plan.length; i++) {
        let item = plan[i];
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

    return warnings;
}

export function createBusReplayPreflight(bus, records, options = {}) {
    let resolvedOptions = mergeReplayOptions(bus, options);
    let sender = bus != null && typeof bus.getSender === "function" ? bus.getSender() : null;
    let messageRouter = bus != null && typeof bus.getMessageRouter === "function"
        ? bus.getMessageRouter()
        : null;
    let registry = getReplayContributionRegistry(resolvedOptions, bus);
    let normalized = normalizeReplayRecords(records, resolvedOptions, registry);
    let validationSession = registry.createReplayValidationSession({
        bus: bus,
        options: resolvedOptions
    });
    let missingHandlers = [];
    let causalityWarnings = collectCausalityWarnings(normalized.plan);

    if (messageRouter != null) {
        for (let i = 0; i < normalized.plan.length; i++) {
            let item = normalized.plan[i];
            try {
                let raw = buildReplayMessage(item);
                messageRouter.assertRoute(raw.body);
            } catch (error) {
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

    return {
        senderAvailable: sender != null,
        messageRouterAvailable: messageRouter != null,
        replayableCount: normalized.plan.length,
        skipped: normalized.skipped,
        missingHandlers: missingHandlers,
        validationErrors: validationErrors,
        causalityWarnings: causalityWarnings,
        ok: sender != null &&
            messageRouter != null &&
            normalized.plan.length > 0 &&
            missingHandlers.length === 0 &&
            validationErrors.length === 0
    };
}

export async function replayBusRecords(bus, records, options = {}) {
    let resolvedOptions = mergeReplayOptions(bus, options);
    let sender = bus != null && typeof bus.getSender === "function" ? bus.getSender() : null;
    let registry = getReplayContributionRegistry(resolvedOptions, bus);
    let normalized = normalizeReplayRecords(records, resolvedOptions, registry);
    let preflight = createBusReplayPreflight(bus, records, resolvedOptions);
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
