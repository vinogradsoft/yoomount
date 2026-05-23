import {createBusMessageDescriptor} from "./BusMessageDescriptor";
import {resolveBusMessageCausality} from "./BusMessageCausality";

export const BUS_CAUSALITY_POLICY_MODES = Object.freeze({
    OFF: "off",
    THROW: "throw"
});

export const DEFAULT_BUS_CAUSALITY_REPEAT_LIMIT = 32;
export const DEFAULT_BUS_CAUSALITY_CORRELATION_LIMIT = 256;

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
            maxTrackedCorrelations: DEFAULT_BUS_CAUSALITY_CORRELATION_LIMIT
        };
    }

    let source = normalizeObject(input) || {};
    let mode = source.enabled === false
        ? BUS_CAUSALITY_POLICY_MODES.OFF
        : resolveString(source.mode) || BUS_CAUSALITY_POLICY_MODES.THROW;

    if (mode !== BUS_CAUSALITY_POLICY_MODES.OFF && mode !== BUS_CAUSALITY_POLICY_MODES.THROW) {
        mode = BUS_CAUSALITY_POLICY_MODES.THROW;
    }

    return {
        mode: mode,
        maxRepeatedSignaturePerCorrelation: normalizePositiveInteger(
            source.maxRepeatedSignaturePerCorrelation,
            DEFAULT_BUS_CAUSALITY_REPEAT_LIMIT
        ),
        maxTrackedCorrelations: normalizePositiveInteger(
            source.maxTrackedCorrelations,
            DEFAULT_BUS_CAUSALITY_CORRELATION_LIMIT
        )
    };
}

export function createBusCausalityPolicyState() {
    return {
        correlations: new Map(),
        correlationOrder: []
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

function getCorrelationState(state, correlationId, policy) {
    if (!state.correlations.has(correlationId)) {
        state.correlations.set(correlationId, {
            signatures: new Map()
        });
        state.correlationOrder.push(correlationId);
    }

    while (state.correlationOrder.length > policy.maxTrackedCorrelations) {
        let expired = state.correlationOrder.shift();
        state.correlations.delete(expired);
    }

    return state.correlations.get(correlationId);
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

    correlation.signatures.set(signature, count);
    return createBusCausalityPolicyDecision(true, null, {
        policy: policy,
        correlationId: correlationId,
        signatureDescriptor: signatureDescriptor,
        signature: signature,
        count: count,
        limit: policy.maxRepeatedSignaturePerCorrelation
    });
}
