function normalizeTargetId(targetId) {
    return typeof targetId === "string" && targetId.length > 0
        ? targetId
        : null;
}

function normalizeTargetSelector(selector) {
    return typeof selector === "string" && selector.trim().length > 0
        ? selector.trim()
        : null;
}

export function createFeedbackTarget({
    id = null,
    selector = null,
    state = "accept",
    over = false,
    variant = null
} = {}) {
    let normalizedId = normalizeTargetId(id);
    let normalizedSelector = normalizeTargetSelector(selector);
    if (normalizedId == null && normalizedSelector == null) {
        return null;
    }

    let target = {
        state: state === "reject" ? "reject" : "accept",
        over: over === true
    };

    if (normalizedId != null) {
        target.id = normalizedId;
    }
    if (normalizedSelector != null) {
        target.selector = normalizedSelector;
    }

    if (typeof variant === "string" && variant.length > 0) {
        target.variant = variant;
    }

    return target;
}

export function createFeedback({
    bodyTarget = null,
    targets = []
} = {}) {
    let normalizedTargets = Array.isArray(targets)
        ? targets.filter((target) => target != null && typeof target === "object")
        : [];

    let feedback = {
        targets: normalizedTargets
    };

    let normalizedBodyTarget = normalizeTargetId(bodyTarget);
    if (normalizedBodyTarget != null) {
        feedback.bodyTarget = normalizedBodyTarget;
    }

    return feedback;
}
