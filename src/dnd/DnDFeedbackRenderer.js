const ATTR = Object.freeze({
    TARGET_ACCEPT: "data-ym-dnd-target-accept",
    TARGET_REJECT: "data-ym-dnd-target-reject",
    TARGET_OVER: "data-ym-dnd-target-over",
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
    }

    render({session = null, activeEntry = null, targetEntries = []} = {}) {
        let body = this.resolveBody();
        let entries = Array.isArray(targetEntries) ? targetEntries : [];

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
        let groupId = activeEntry.spec != null && typeof activeEntry.spec.groupId === "string"
            ? activeEntry.spec.groupId
            : null;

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

        setFlag(body, ATTR.FEEDBACK_ACCEPT, accepted);
        setFlag(body, ATTR.FEEDBACK_REJECT, !accepted);
        setValue(body, ATTR.FEEDBACK_EFFECT, accepted ? decision.effect : null);
        setValue(body, ATTR.FEEDBACK_TARGET, typeof activeEntry.id === "string" ? activeEntry.id : null);
    }

    clear({targetEntries = []} = {}) {
        let entries = Array.isArray(targetEntries) ? targetEntries : [];
        for (let i = 0; i < entries.length; i++) {
            let item = entries[i];
            clearTargetState(item != null ? item.element : null);
        }

        let body = this.resolveBody();
        clearBodyState(body);
    }

}
