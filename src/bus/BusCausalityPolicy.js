import {createBusMessageDescriptor} from "./BusMessageDescriptor";
import {resolveBusMessageCausality} from "./BusMessageCausality";
import {
    createBusCausalityGraphDiagnostics,
    createBusCausalityGraphNode,
    createBusCausalityGraphPreview
} from "./BusCausalityGraphDiagnostics";

export const BUS_CAUSALITY_POLICY_MODES = Object.freeze({
    OFF: "off",
    THROW: "throw"
});

export const DEFAULT_BUS_CAUSALITY_REPEAT_LIMIT = 32;
export const DEFAULT_BUS_CAUSALITY_CORRELATION_LIMIT = 256;
export const DEFAULT_BUS_CAUSALITY_MESSAGE_LIMIT = 512;
export const BUS_CAUSALITY_GRAPH_WARNING_CODES = Object.freeze([
    "missing-message-id",
    "repeated-message-id",
    "orphan-causation",
    "self-causation",
    "causality-cycle"
]);
export const BUS_CAUSALITY_REPLAY_WARNING_CODES = Object.freeze([
    "causation-without-correlation",
    "repeated-causality-key",
    "missing-message-id",
    "repeated-message-id",
    "orphan-causation",
    "self-causation",
    "causality-cycle"
]);

const BUS_CAUSALITY_POLICY_KEYS = Object.freeze([
    "enabled",
    "mode",
    "maxRepeatedSignaturePerCorrelation",
    "maxTrackedCorrelations",
    "maxTrackedMessagesPerCorrelation"
]);

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizePositiveInteger(value, fallback) {
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

function normalizeObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function normalizeGraphWarningCode(value) {
    if (typeof value !== "string" || value.length === 0) {
        return null;
    }

    if (BUS_CAUSALITY_GRAPH_WARNING_CODES.indexOf(value) === -1) {
        throw new Error("Unknown causality graph warning code: " + value);
    }

    return value;
}

function normalizeBlockedGraphWarnings(value) {
    if (value === true) {
        return BUS_CAUSALITY_GRAPH_WARNING_CODES.slice();
    }
    if (!Array.isArray(value)) {
        return [];
    }

    let result = [];
    for (let i = 0; i < value.length; i++) {
        let code = normalizeGraphWarningCode(value[i]);
        if (code != null && result.indexOf(code) === -1) {
            result.push(code);
        }
    }
    return result;
}

function normalizeReplayWarningCode(value) {
    if (typeof value !== "string" || value.length === 0) {
        return null;
    }

    if (BUS_CAUSALITY_REPLAY_WARNING_CODES.indexOf(value) === -1) {
        throw new Error("Unknown causality replay warning code: " + value);
    }

    return value;
}

function normalizeBlockedReplayWarnings(value) {
    if (value === true) {
        return BUS_CAUSALITY_REPLAY_WARNING_CODES.slice();
    }
    if (!Array.isArray(value)) {
        return [];
    }

    let result = [];
    for (let i = 0; i < value.length; i++) {
        let code = normalizeReplayWarningCode(value[i]);
        if (code != null && result.indexOf(code) === -1) {
            result.push(code);
        }
    }
    return result;
}

function hasOwnProperty(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function mergeUniqueStringArray(...inputs) {
    let result = [];
    let seen = new Set();

    for (let i = 0; i < inputs.length; i++) {
        let values = normalizeBlockedGraphWarnings(inputs[i]);
        for (let j = 0; j < values.length; j++) {
            if (seen.has(values[j])) {
                continue;
            }
            seen.add(values[j]);
            result.push(values[j]);
        }
    }

    return result;
}

function mergeUniqueReplayWarningArray(...inputs) {
    let result = [];
    let seen = new Set();

    for (let i = 0; i < inputs.length; i++) {
        let values = normalizeBlockedReplayWarnings(inputs[i]);
        for (let j = 0; j < values.length; j++) {
            if (seen.has(values[j])) {
                continue;
            }
            seen.add(values[j]);
            result.push(values[j]);
        }
    }

    return result;
}

function cloneStable(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneStable(item));
    }

    let object = normalizeObject(value);
    if (object == null) {
        return value;
    }

    let result = {};
    let keys = Object.getOwnPropertyNames(object).sort();
    for (let i = 0; i < keys.length; i++) {
        result[keys[i]] = cloneStable(object[keys[i]]);
    }
    return result;
}

export function normalizeBusCausalityPolicy(input = null) {
    if (input === false) {
        return {
            mode: BUS_CAUSALITY_POLICY_MODES.OFF,
            maxRepeatedSignaturePerCorrelation: DEFAULT_BUS_CAUSALITY_REPEAT_LIMIT,
            maxTrackedCorrelations: DEFAULT_BUS_CAUSALITY_CORRELATION_LIMIT,
            maxTrackedMessagesPerCorrelation: DEFAULT_BUS_CAUSALITY_MESSAGE_LIMIT,
            blockGraphWarnings: []
        };
    }

    let source = normalizeObject(input) || {};
    let mode = source.enabled === false
        ? BUS_CAUSALITY_POLICY_MODES.OFF
        : resolveString(source.mode) || BUS_CAUSALITY_POLICY_MODES.THROW;

    if (mode !== BUS_CAUSALITY_POLICY_MODES.OFF && mode !== BUS_CAUSALITY_POLICY_MODES.THROW) {
        mode = BUS_CAUSALITY_POLICY_MODES.THROW;
    }

    let normalized = {
        mode: mode,
        maxRepeatedSignaturePerCorrelation: normalizePositiveInteger(
            source.maxRepeatedSignaturePerCorrelation,
            DEFAULT_BUS_CAUSALITY_REPEAT_LIMIT
        ),
        maxTrackedCorrelations: normalizePositiveInteger(
            source.maxTrackedCorrelations,
            DEFAULT_BUS_CAUSALITY_CORRELATION_LIMIT
        ),
        maxTrackedMessagesPerCorrelation: normalizePositiveInteger(
            source.maxTrackedMessagesPerCorrelation,
            DEFAULT_BUS_CAUSALITY_MESSAGE_LIMIT
        ),
        blockGraphWarnings: normalizeBlockedGraphWarnings(source.blockGraphWarnings)
    };
    if (hasOwnProperty(source, "blockReplayWarnings")) {
        normalized.blockReplayWarnings = normalizeBlockedReplayWarnings(source.blockReplayWarnings);
    }
    return normalized;
}

export function mergeBusCausalityPolicyConfig(base = null, override = null, {
    blockGraphWarnings = "replace",
    blockReplayWarnings = "replace"
} = {}) {
    let baseObject = normalizeObject(base);
    let overrideObject = normalizeObject(override);
    if (override === false) {
        return normalizeBusCausalityPolicy(false);
    }

    let merged = {};
    for (let i = 0; i < BUS_CAUSALITY_POLICY_KEYS.length; i++) {
        let key = BUS_CAUSALITY_POLICY_KEYS[i];
        if (hasOwnProperty(baseObject, key)) {
            merged[key] = baseObject[key];
        }
        if (hasOwnProperty(overrideObject, key)) {
            merged[key] = overrideObject[key];
        }
    }

    if (hasOwnProperty(baseObject, "blockGraphWarnings")
        || hasOwnProperty(overrideObject, "blockGraphWarnings")) {
        if (blockGraphWarnings === "merge") {
            merged.blockGraphWarnings = mergeUniqueStringArray(
                baseObject != null ? baseObject.blockGraphWarnings : null,
                overrideObject != null ? overrideObject.blockGraphWarnings : null
            );
        } else if (hasOwnProperty(overrideObject, "blockGraphWarnings")) {
            merged.blockGraphWarnings = normalizeBlockedGraphWarnings(overrideObject.blockGraphWarnings);
        } else {
            merged.blockGraphWarnings = normalizeBlockedGraphWarnings(baseObject.blockGraphWarnings);
        }
    }
    if (hasOwnProperty(baseObject, "blockReplayWarnings")
        || hasOwnProperty(overrideObject, "blockReplayWarnings")) {
        if (blockReplayWarnings === "merge") {
            merged.blockReplayWarnings = mergeUniqueReplayWarningArray(
                baseObject != null ? baseObject.blockReplayWarnings : null,
                overrideObject != null ? overrideObject.blockReplayWarnings : null
            );
        } else if (hasOwnProperty(overrideObject, "blockReplayWarnings")) {
            merged.blockReplayWarnings = normalizeBlockedReplayWarnings(overrideObject.blockReplayWarnings);
        } else {
            merged.blockReplayWarnings = normalizeBlockedReplayWarnings(baseObject.blockReplayWarnings);
        }
    }

    return normalizeBusCausalityPolicy(merged);
}

export function createBusCausalityPolicyState() {
    return {
        correlations: new Map(),
        correlationOrder: []
    };
}

function parseBusCausalitySignatureDescriptor(signature) {
    if (typeof signature !== "string" || signature.length === 0) {
        return null;
    }

    try {
        let descriptor = JSON.parse(signature);
        return normalizeObject(descriptor);
    } catch (error) {
        return null;
    }
}

function normalizeDiagnosticCount(value) {
    return Number.isInteger(value) && value > 0 ? value : 0;
}

function normalizeDiagnosticKey(value) {
    return typeof value === "string" ? value : String(value);
}

function appendUnique(target, value) {
    if (typeof value !== "string" || value.length === 0 || target.indexOf(value) !== -1) {
        return;
    }

    target.push(value);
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

function collectCorrelationIds(state) {
    let correlations = state != null && state.correlations instanceof Map
        ? state.correlations
        : new Map();
    let orderedIds = Array.isArray(state != null ? state.correlationOrder : null)
        ? state.correlationOrder
        : [];
    let ids = [];
    let seen = new Set();

    for (let i = 0; i < orderedIds.length; i++) {
        let id = orderedIds[i];
        if (!correlations.has(id) || seen.has(id)) {
            continue;
        }
        ids.push(id);
        seen.add(id);
    }

    correlations.forEach((value, id) => {
        if (!seen.has(id)) {
            ids.push(id);
            seen.add(id);
        }
    });

    return ids;
}

function sortSignatureDiagnostics(left, right) {
    if (left.count !== right.count) {
        return right.count - left.count;
    }
    return left.signature < right.signature ? -1 : left.signature > right.signature ? 1 : 0;
}

function getCorrelationMessages(correlation = null) {
    return correlation != null && Array.isArray(correlation.messages)
        ? correlation.messages
        : [];
}

function collectBlockedGraphWarnings(graphPreview = null, policy = null) {
    let blockedCodes = policy != null && Array.isArray(policy.blockGraphWarnings)
        ? policy.blockGraphWarnings
        : [];
    if (blockedCodes.length === 0 || graphPreview == null || !Array.isArray(graphPreview.warnings)) {
        return [];
    }

    return graphPreview.warnings.filter((warning) => {
        return warning != null && blockedCodes.indexOf(warning.code) !== -1;
    });
}

export function createBusCausalityGraphWarningSummary(warnings = []) {
    let items = Array.isArray(warnings) ? warnings : [];
    let reasons = new Map();
    let indexes = [];
    let messageIds = [];
    let causationIds = [];
    let cycleMessageIds = [];

    for (let i = 0; i < items.length; i++) {
        let warning = normalizeObject(items[i]);
        if (warning == null) {
            continue;
        }

        incrementCount(reasons, resolveString(warning.code));
        if (Number.isInteger(warning.index) && indexes.indexOf(warning.index) === -1) {
            indexes.push(warning.index);
        }
        appendUnique(messageIds, resolveString(warning.messageId));
        appendUnique(causationIds, resolveString(warning.causationId));

        let warningCycleIds = Array.isArray(warning.cycleMessageIds) ? warning.cycleMessageIds : [];
        for (let j = 0; j < warningCycleIds.length; j++) {
            appendUnique(cycleMessageIds, resolveString(warningCycleIds[j]));
        }
    }

    indexes.sort((first, second) => first - second);
    return {
        count: items.length,
        reasons: countMapToList(reasons, "reason"),
        indexes: indexes,
        messageIds: messageIds,
        causationIds: causationIds,
        cycleMessageIds: cycleMessageIds
    };
}

export function createBusCausalitySignatureDescriptor(message = null) {
    let descriptor = createBusMessageDescriptor(message);
    let causality = resolveBusMessageCausality(message) || {};
    let signature = {
        name: resolveString(descriptor.name),
        family: resolveString(descriptor.family),
        room: resolveString(descriptor.room)
    };

    let source = cloneStable(causality.source);
    let target = cloneStable(causality.target);
    if (typeof source !== "undefined") {
        signature.source = source;
    }
    if (typeof target !== "undefined") {
        signature.target = target;
    }

    return signature;
}

export function createBusCausalitySignature(message = null) {
    return JSON.stringify(createBusCausalitySignatureDescriptor(message));
}

export function createBusCausalityPolicyStateDiagnostics(state = createBusCausalityPolicyState(), inputPolicy = null) {
    let policy = normalizeBusCausalityPolicy(inputPolicy);
    let correlations = state != null && state.correlations instanceof Map
        ? state.correlations
        : new Map();
    let correlationIds = collectCorrelationIds(state);
    let limit = policy.maxRepeatedSignaturePerCorrelation;
    let summary = {
        enabled: policy.mode !== BUS_CAUSALITY_POLICY_MODES.OFF,
        correlationCount: 0,
        signatureCount: 0,
        messageCount: 0,
        repeatedSignatureCount: 0,
        atLimitCount: 0,
        overLimitCount: 0,
        maxSignatureCount: 0,
        trackedMessageCount: 0,
        truncatedCorrelationCount: 0,
        droppedMessageCount: 0,
        causalityWarningCount: 0,
        causalityCycleCount: 0,
        orphanCausationCount: 0,
        duplicateMessageIdCount: 0,
        selfCausationCount: 0,
        missingMessageIdCount: 0,
        limit: limit
    };
    let correlationDiagnostics = correlationIds.map((correlationId) => {
        let correlation = correlations.get(correlationId) || {};
        let signatures = correlation.signatures instanceof Map
            ? correlation.signatures
            : new Map();
        let totalCount = 0;
        let maxCount = 0;
        let signatureDiagnostics = [];

        signatures.forEach((countValue, signatureKey) => {
            let count = normalizeDiagnosticCount(countValue);
            let signature = normalizeDiagnosticKey(signatureKey);
            let atLimit = count >= limit;
            let overLimit = count > limit;

            totalCount += count;
            maxCount = Math.max(maxCount, count);
            summary.signatureCount++;
            summary.messageCount += count;
            summary.repeatedSignatureCount += count > 1 ? 1 : 0;
            summary.atLimitCount += atLimit ? 1 : 0;
            summary.overLimitCount += overLimit ? 1 : 0;
            summary.maxSignatureCount = Math.max(summary.maxSignatureCount, count);

            signatureDiagnostics.push({
                signature: signature,
                signatureDescriptor: parseBusCausalitySignatureDescriptor(signature),
                count: count,
                limit: limit,
                remaining: Math.max(limit - count, 0),
                atLimit: atLimit,
                overLimit: overLimit
            });
        });

        signatureDiagnostics.sort(sortSignatureDiagnostics);
        let messages = getCorrelationMessages(correlation);
        let graphDiagnostics = createBusCausalityGraphDiagnostics(messages, {
            messageLimit: policy.maxTrackedMessagesPerCorrelation,
            droppedMessageCount: correlation.droppedMessageCount
        });
        summary.trackedMessageCount += graphDiagnostics.trackedMessageCount;
        summary.truncatedCorrelationCount += graphDiagnostics.truncated ? 1 : 0;
        summary.droppedMessageCount += graphDiagnostics.droppedMessageCount;
        summary.causalityWarningCount += graphDiagnostics.warningCount;
        summary.causalityCycleCount += graphDiagnostics.cycleCount;
        summary.orphanCausationCount += graphDiagnostics.orphanCausationCount;
        summary.duplicateMessageIdCount += graphDiagnostics.duplicateMessageIdCount;
        summary.selfCausationCount += graphDiagnostics.selfCausationCount;
        summary.missingMessageIdCount += graphDiagnostics.missingMessageIdCount;

        return {
            correlationId: normalizeDiagnosticKey(correlationId),
            signatureCount: signatureDiagnostics.length,
            messageCount: totalCount,
            repeatedSignatureCount: signatureDiagnostics.filter((entry) => entry.count > 1).length,
            maxSignatureCount: maxCount,
            signatures: signatureDiagnostics,
            causalityGraph: graphDiagnostics
        };
    });

    summary.correlationCount = correlationDiagnostics.length;

    return {
        policy: policy,
        summary: summary,
        trackedCorrelationIds: correlationDiagnostics.map((entry) => entry.correlationId),
        correlations: correlationDiagnostics
    };
}

export function createBusCausalityPolicyMessageDiagnostics(
    message = null,
    state = createBusCausalityPolicyState(),
    inputPolicy = null
) {
    let policy = normalizeBusCausalityPolicy(inputPolicy);
    let enabled = policy.mode !== BUS_CAUSALITY_POLICY_MODES.OFF;
    let causality = resolveBusMessageCausality(message);
    let correlationId = causality != null ? resolveString(causality.correlationId) : null;
    let signatureDescriptor = createBusCausalitySignatureDescriptor(message);
    let signature = JSON.stringify(signatureDescriptor);
    let correlations = state != null && state.correlations instanceof Map
        ? state.correlations
        : new Map();
    let correlation = correlationId != null ? correlations.get(correlationId) : null;
    let signatures = correlation != null && correlation.signatures instanceof Map
        ? correlation.signatures
        : new Map();
    let currentCount = normalizeDiagnosticCount(signatures.get(signature));
    let nextCount = enabled && correlationId != null ? currentCount + 1 : currentCount;
    let limit = policy.maxRepeatedSignaturePerCorrelation;
    let wouldExceedLimit = enabled && correlationId != null && nextCount > limit;
    let graphPreview = enabled && correlationId != null
        ? createBusCausalityGraphPreview(getCorrelationMessages(correlation), message, {
            nextIndex: correlation != null && Number.isInteger(correlation.nextMessageIndex)
                ? correlation.nextMessageIndex
                : null,
            messageLimit: policy.maxTrackedMessagesPerCorrelation
        })
        : null;
    let blockedGraphWarnings = collectBlockedGraphWarnings(graphPreview, policy);
    let blockedGraphWarningSummary = createBusCausalityGraphWarningSummary(blockedGraphWarnings);
    let wouldBlockGraphWarning = blockedGraphWarnings.length > 0;
    let ok = !wouldExceedLimit && !wouldBlockGraphWarning;

    return {
        policy: policy,
        enabled: enabled,
        tracked: enabled && correlationId != null,
        correlationId: correlationId,
        correlationTracked: correlation != null,
        signature: signature,
        signatureDescriptor: signatureDescriptor,
        currentCount: currentCount,
        nextCount: nextCount,
        limit: limit,
        remaining: Math.max(limit - currentCount, 0),
        remainingAfterNext: Math.max(limit - nextCount, 0),
        atLimit: currentCount >= limit,
        overLimit: currentCount > limit,
        wouldReachLimit: enabled && correlationId != null && nextCount >= limit,
        wouldExceedLimit: wouldExceedLimit,
        wouldBlockGraphWarning: wouldBlockGraphWarning,
        blockedGraphWarnings: blockedGraphWarnings,
        blockedGraphWarningSummary: blockedGraphWarningSummary,
        causalityGraph: graphPreview,
        ok: ok,
        reason: wouldExceedLimit
            ? "causality-signature-repeat-limit"
            : wouldBlockGraphWarning ? "causality-graph-warning" : null
    };
}

function getCorrelationState(state, correlationId, policy) {
    if (!state.correlations.has(correlationId)) {
        state.correlations.set(correlationId, {
            signatures: new Map(),
            messages: [],
            nextMessageIndex: 0,
            droppedMessageCount: 0
        });
        state.correlationOrder.push(correlationId);
    }

    while (state.correlationOrder.length > policy.maxTrackedCorrelations) {
        let expired = state.correlationOrder.shift();
        state.correlations.delete(expired);
    }

    return state.correlations.get(correlationId);
}

function appendCorrelationMessage(correlation, message, policy) {
    if (!Array.isArray(correlation.messages)) {
        correlation.messages = [];
    }
    if (!Number.isInteger(correlation.nextMessageIndex)) {
        correlation.nextMessageIndex = correlation.messages.length;
    }
    if (!Number.isInteger(correlation.droppedMessageCount)) {
        correlation.droppedMessageCount = 0;
    }

    correlation.messages.push(createBusCausalityGraphNode(message, correlation.nextMessageIndex));
    correlation.nextMessageIndex++;

    while (correlation.messages.length > policy.maxTrackedMessagesPerCorrelation) {
        correlation.messages.shift();
        correlation.droppedMessageCount++;
    }
}

export function createBusCausalityPolicyDecision(ok, reason = null, details = {}) {
    return {
        ok: ok,
        reason: reason,
        ...details
    };
}

export function applyBusCausalityPolicy(message = null, state = createBusCausalityPolicyState(), inputPolicy = null) {
    let policy = normalizeBusCausalityPolicy(inputPolicy);
    if (policy.mode === BUS_CAUSALITY_POLICY_MODES.OFF) {
        return createBusCausalityPolicyDecision(true, null, {
            policy: policy
        });
    }

    let causality = resolveBusMessageCausality(message);
    let correlationId = causality != null ? resolveString(causality.correlationId) : null;
    if (correlationId == null) {
        return createBusCausalityPolicyDecision(true, null, {
            policy: policy
        });
    }

    let signatureDescriptor = createBusCausalitySignatureDescriptor(message);
    let signature = JSON.stringify(signatureDescriptor);
    let correlation = getCorrelationState(state, correlationId, policy);
    let count = (correlation.signatures.get(signature) || 0) + 1;
    if (count > policy.maxRepeatedSignaturePerCorrelation) {
        return createBusCausalityPolicyDecision(false, "causality-signature-repeat-limit", {
            policy: policy,
            correlationId: correlationId,
            signatureDescriptor: signatureDescriptor,
            signature: signature,
            count: count,
            limit: policy.maxRepeatedSignaturePerCorrelation
        });
    }

    let graphPreview = createBusCausalityGraphPreview(getCorrelationMessages(correlation), message, {
        nextIndex: Number.isInteger(correlation.nextMessageIndex)
            ? correlation.nextMessageIndex
            : null,
        messageLimit: policy.maxTrackedMessagesPerCorrelation
    });
    let blockedGraphWarnings = collectBlockedGraphWarnings(graphPreview, policy);
    if (blockedGraphWarnings.length > 0) {
        return createBusCausalityPolicyDecision(false, "causality-graph-warning", {
            policy: policy,
            correlationId: correlationId,
            signatureDescriptor: signatureDescriptor,
            signature: signature,
            count: count,
            limit: policy.maxRepeatedSignaturePerCorrelation,
            blockedGraphWarnings: blockedGraphWarnings,
            blockedGraphWarningSummary: createBusCausalityGraphWarningSummary(blockedGraphWarnings),
            causalityGraph: graphPreview
        });
    }

    correlation.signatures.set(signature, count);
    appendCorrelationMessage(correlation, message, policy);
    return createBusCausalityPolicyDecision(true, null, {
        policy: policy,
        correlationId: correlationId,
        signatureDescriptor: signatureDescriptor,
        signature: signature,
        count: count,
        limit: policy.maxRepeatedSignaturePerCorrelation
    });
}
