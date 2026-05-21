export const BUS_MESSAGE_SEMANTIC_KINDS = Object.freeze({
    SEMANTIC: "semantic",
    TRANSIENT: "transient"
});

function normalizeSemanticKind(classification = {}) {
    if (classification != null && classification.transient === true) {
        return BUS_MESSAGE_SEMANTIC_KINDS.TRANSIENT;
    }

    if (classification != null && classification.semanticKind === BUS_MESSAGE_SEMANTIC_KINDS.TRANSIENT) {
        return BUS_MESSAGE_SEMANTIC_KINDS.TRANSIENT;
    }

    return BUS_MESSAGE_SEMANTIC_KINDS.SEMANTIC;
}

export function createBusMessageSemanticDecision(classification = {}, {
    includeTransient = false
} = {}) {
    let semanticKind = normalizeSemanticKind(classification);
    let transient = semanticKind === BUS_MESSAGE_SEMANTIC_KINDS.TRANSIENT;

    if (transient && includeTransient !== true) {
        return {
            ok: false,
            reason: "transient-message",
            semanticKind: semanticKind,
            transient: true,
            includeTransient: false
        };
    }

    return {
        ok: true,
        reason: null,
        semanticKind: semanticKind,
        transient: transient,
        includeTransient: includeTransient === true
    };
}

