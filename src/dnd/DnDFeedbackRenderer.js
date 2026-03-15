const ATTR = Object.freeze({
    TARGET_ACCEPT: "data-ym-dnd-target-accept",
    TARGET_REJECT: "data-ym-dnd-target-reject",
    TARGET_OVER: "data-ym-dnd-target-over",
    TARGET_VARIANT: "data-ym-dnd-target-variant",
    FEEDBACK_ACTIVE: "data-ym-dnd-feedback-active",
    FEEDBACK_ACCEPT: "data-ym-dnd-feedback-accept",
    FEEDBACK_REJECT: "data-ym-dnd-feedback-reject",
    FEEDBACK_STATE: "data-ym-dnd-state",
    FEEDBACK_EFFECT: "data-ym-dnd-effect",
    FEEDBACK_TARGET: "data-ym-dnd-target"
});

function setFlag(element, attrName, enabled) {
    if (!(element instanceof Element)) {
        return;
    }

    if (enabled) {
        element.setAttribute(attrName, "true");
    } else {
        element.removeAttribute(attrName);
    }
}

function setValue(element, attrName, value) {
    if (!(element instanceof Element)) {
        return;
    }

    if (typeof value === "string" && value.length > 0) {
        element.setAttribute(attrName, value);
    } else {
        element.removeAttribute(attrName);
    }
}

function clearTargetState(element) {
    if (!(element instanceof Element)) {
        return;
    }

    element.removeAttribute(ATTR.TARGET_ACCEPT);
    element.removeAttribute(ATTR.TARGET_REJECT);
    element.removeAttribute(ATTR.TARGET_OVER);
    element.removeAttribute(ATTR.TARGET_VARIANT);
}

function clearBodyState(body) {
    if (!(body instanceof Element)) {
        return;
    }

    body.removeAttribute(ATTR.FEEDBACK_ACTIVE);
    body.removeAttribute(ATTR.FEEDBACK_ACCEPT);
    body.removeAttribute(ATTR.FEEDBACK_REJECT);
    body.removeAttribute(ATTR.FEEDBACK_STATE);
    body.removeAttribute(ATTR.FEEDBACK_EFFECT);
    body.removeAttribute(ATTR.FEEDBACK_TARGET);
}

function resolveFeedbackEntryById(entries, id) {
    if (!Array.isArray(entries) || typeof id !== "string" || id.length < 1) {
        return null;
    }

    return entries.find((candidate) => candidate != null && candidate.id === id) || null;
}

function resolveFeedbackEntryBySelector(selector) {
    if (typeof document === "undefined"
        || typeof selector !== "string"
        || selector.trim().length < 1) {
        return null;
    }

    let element = document.querySelector(selector.trim());
    if (!(element instanceof Element)) {
        return null;
    }

    return {
        id: null,
        element,
        spec: {}
    };
}

function resolveFeedbackTargets(activeEntry, entries) {
    let decision = activeEntry != null ? activeEntry.decision : null;
    let feedback = decision != null && decision.meta != null && typeof decision.meta.feedback === "object"
        ? decision.meta.feedback
        : null;
    let items = Array.isArray(feedback != null ? feedback.targets : null)
        ? feedback.targets
        : null;

    if (items == null || items.length < 1) {
        return [];
    }

    let resolved = [];
    for (let i = 0; i < items.length; i++) {
        let item = items[i];
        if (item == null || typeof item !== "object") {
            continue;
        }

        let entry = resolveFeedbackEntryBySelector(item.selector)
            || resolveFeedbackEntryById(entries, item.id);
        if (entry == null) {
            continue;
        }

        resolved.push({
            entry,
            state: item.state === "reject" ? "reject" : "accept",
            over: item.over === true,
            variant: typeof item.variant === "string" && item.variant.length > 0
                ? item.variant
                : null
        });
    }

    return resolved;
}

export default class DnDFeedbackRenderer {

    constructor({resolveBody = null} = {}) {
        this.resolveBody = typeof resolveBody === "function"
            ? resolveBody
            : function () {
                if (typeof document === "undefined") {
                    return null;
                }
                return document.body || null;
            };
        this.explicitElements = new Set();
    }

    clearExplicitTargetState() {
        for (let element of this.explicitElements) {
            clearTargetState(element);
        }
        this.explicitElements.clear();
    }

    render({session = null, activeEntry = null, targetEntries = []} = {}) {
        let body = this.resolveBody();
        let entries = Array.isArray(targetEntries) ? targetEntries : [];

        this.clearExplicitTargetState();
        for (let i = 0; i < entries.length; i++) {
            let item = entries[i];
            clearTargetState(item != null ? item.element : null);
        }

        if (session == null) {
            clearBodyState(body);
            return;
        }

        setFlag(body, ATTR.FEEDBACK_ACTIVE, true);
        setValue(body, ATTR.FEEDBACK_STATE, session.state);

        if (activeEntry == null || activeEntry.decision == null) {
            body.removeAttribute(ATTR.FEEDBACK_ACCEPT);
            body.removeAttribute(ATTR.FEEDBACK_REJECT);
            body.removeAttribute(ATTR.FEEDBACK_EFFECT);
            body.removeAttribute(ATTR.FEEDBACK_TARGET);
            return;
        }

        let decision = activeEntry.decision;
        let accepted = decision.accepted === true;
        let explicitTargets = resolveFeedbackTargets(activeEntry, entries);
        let groupId = activeEntry.spec != null && typeof activeEntry.spec.groupId === "string"
            ? activeEntry.spec.groupId
            : null;

        if (explicitTargets.length > 0) {
            for (let i = 0; i < explicitTargets.length; i++) {
                let item = explicitTargets[i];
                if (item.entry != null && item.entry.element instanceof Element) {
                    this.explicitElements.add(item.entry.element);
                }
                if (item.state === "reject") {
                    setFlag(item.entry.element, ATTR.TARGET_REJECT, true);
                } else {
                    setFlag(item.entry.element, ATTR.TARGET_ACCEPT, true);
                    setFlag(item.entry.element, ATTR.TARGET_OVER, item.over);
                }
                setValue(item.entry.element, ATTR.TARGET_VARIANT, item.variant);
            }
        } else {
            for (let i = 0; i < entries.length; i++) {
                let item = entries[i];
                if (item == null) {
                    continue;
                }

                let sameGroup = groupId != null
                    && item.spec != null
                    && item.spec.groupId === groupId;

                if (item !== activeEntry && !sameGroup) {
                    continue;
                }

                if (accepted) {
                    setFlag(item.element, ATTR.TARGET_ACCEPT, true);
                    setFlag(item.element, ATTR.TARGET_OVER, true);
                } else {
                    setFlag(item.element, ATTR.TARGET_REJECT, true);
                }
            }
        }

        setFlag(body, ATTR.FEEDBACK_ACCEPT, accepted);
        setFlag(body, ATTR.FEEDBACK_REJECT, !accepted);
        setValue(body, ATTR.FEEDBACK_EFFECT, accepted ? decision.effect : null);
        setValue(
            body,
            ATTR.FEEDBACK_TARGET,
            decision != null
            && decision.meta != null
            && decision.meta.feedback != null
            && typeof decision.meta.feedback.bodyTarget === "string"
                ? decision.meta.feedback.bodyTarget
                : typeof activeEntry.id === "string"
                    ? activeEntry.id
                    : null
        );
    }

    clear({targetEntries = []} = {}) {
        let entries = Array.isArray(targetEntries) ? targetEntries : [];
        this.clearExplicitTargetState();
        for (let i = 0; i < entries.length; i++) {
            let item = entries[i];
            clearTargetState(item != null ? item.element : null);
        }

        let body = this.resolveBody();
        clearBodyState(body);
    }

}
