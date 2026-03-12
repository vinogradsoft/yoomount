import {DND_EFFECTS, DND_EVENT_TYPES, DND_SESSION_STATES} from "./DnDConstants";
import DnDSession from "./DnDSession";

const VALID_EFFECTS = new Set(Object.values(DND_EFFECTS));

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

function createId() {
    return "dnd-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function normalizeEffects(effects) {
    let items = Array.isArray(effects) ? effects : [effects];
    let normalized = [];

    for (let i = 0; i < items.length; i++) {
        let effect = items[i];
        if (typeof effect === "string" && VALID_EFFECTS.has(effect) && effect !== DND_EFFECTS.NONE && !normalized.includes(effect)) {
            normalized.push(effect);
        }
    }

    if (normalized.length < 1) {
        normalized.push(DND_EFFECTS.MOVE);
    }

    return normalized;
}

function normalizeSourceSpec(source) {
    let spec = source != null && typeof source.getDnDSourceSpec === "function"
        ? source.getDnDSourceSpec()
        : source;

    if (spec == null || typeof spec !== "object") {
        throw new Error("DnD source spec must be an object");
    }

    if (typeof spec.id !== "string" || spec.id.length < 1) {
        throw new Error("DnD source spec requires a non-empty id");
    }

    return spec;
}

function normalizeTargetSpec(target) {
    let spec = target != null && typeof target.toTargetSpec === "function"
        ? target.toTargetSpec()
        : target != null && typeof target.getDnDTargetSpec === "function"
            ? target.getDnDTargetSpec()
            : target;

    if (spec == null || typeof spec !== "object") {
        throw new Error("DnD target spec must be an object");
    }

    if (typeof spec.id !== "string" || spec.id.length < 1) {
        throw new Error("DnD target spec requires a non-empty id");
    }

    return spec;
}

function normalizePayload(payload, sourceSpec) {
    let value = payload;
    if (value == null && typeof sourceSpec.createPayload === "function") {
        value = sourceSpec.createPayload();
    }

    if (value == null || typeof value !== "object") {
        value = {
            type: sourceSpec.type,
            data: null
        };
    }

    let type = typeof value.type === "string" && value.type.length > 0
        ? value.type
        : sourceSpec.type;

    if (typeof type !== "string" || type.length < 1) {
        throw new Error("DnD payload requires a non-empty type");
    }

    return {
        type: type,
        data: Object.prototype.hasOwnProperty.call(value, "data") ? value.data : value,
        meta: value.meta && typeof value.meta === "object" ? cloneValue(value.meta) : null
    };
}

function normalizeDecisionResult(result, session) {
    let defaultEffect = session.allowedEffects[0];
    let meta = result != null
        && typeof result === "object"
        && Object.prototype.hasOwnProperty.call(result, "meta")
        ? cloneValue(result.meta)
        : null;

    if (result === true) {
        return {
            accepted: true,
            effect: defaultEffect,
            reason: null,
            meta: null
        };
    }

    if (typeof result === "string") {
        return {
            accepted: true,
            effect: result,
            reason: null,
            meta: null
        };
    }

    if (result == null || result === false) {
        return {
            accepted: false,
            effect: DND_EFFECTS.NONE,
            reason: null,
            meta: null
        };
    }

    let accepted = result.accepted === true || result.canDrop === true;
    let effect = typeof result.effect === "string"
        ? result.effect
        : typeof result.dropEffect === "string"
            ? result.dropEffect
            : accepted
                ? defaultEffect
                : DND_EFFECTS.NONE;

    if (accepted && !session.allowedEffects.includes(effect)) {
        return {
            accepted: false,
            effect: DND_EFFECTS.NONE,
            reason: "effect-not-allowed",
            meta: meta
        };
    }

    if (accepted && !VALID_EFFECTS.has(effect)) {
        return {
            accepted: false,
            effect: DND_EFFECTS.NONE,
            reason: "effect-not-supported",
            meta: meta
        };
    }

    return {
        accepted: accepted,
        effect: accepted ? effect : DND_EFFECTS.NONE,
        reason: typeof result.reason === "string" ? result.reason : null,
        meta: meta
    };
}

function cloneSession(session) {
    if (session == null) {
        return null;
    }
    if (session instanceof DnDSession) {
        return session.toJSON();
    }
    return cloneValue(session);
}

export default class DnDRuntime {

    constructor() {
        this.sources = new Map();
        this.targets = new Map();
        this.listeners = new Map();
        this.session = null;
        this.lastCompletedSession = null;
    }

    registerSource(source) {
        let spec = normalizeSourceSpec(source);
        this.sources.set(spec.id, spec);
        return spec.id;
    }

    unregisterSource(sourceId) {
        return this.sources.delete(sourceId);
    }

    registerTarget(target) {
        let spec = normalizeTargetSpec(target);
        this.targets.set(spec.id, spec);
        return spec.id;
    }

    unregisterTarget(targetId) {
        return this.targets.delete(targetId);
    }

    getRegisteredSourceIds() {
        return Array.from(this.sources.keys());
    }

    getRegisteredTargetIds() {
        return Array.from(this.targets.keys());
    }

    addStateListener(listener) {
        this.listeners.set(listener, listener);
    }

    removeStateListener(listener) {
        this.listeners.delete(listener);
    }

    startSession({sourceId, payload = null, allowedEffects = null, meta = null} = {}) {
        if (this.session != null) {
            throw new Error("DnD session is already active");
        }

        let source = this.sources.get(sourceId);
        if (source == null) {
            throw new Error("DnD source \"" + sourceId + "\" is not registered");
        }

        this.session = new DnDSession({
            id: createId(),
            sourceId: sourceId,
            payload: normalizePayload(payload, source),
            allowedEffects: normalizeEffects(allowedEffects || source.allowedEffects),
            meta: meta && typeof meta === "object" ? cloneValue(meta) : null,
            state: DND_SESSION_STATES.DRAGGING,
            activeTargetId: null,
            activeDecision: null,
            startedAt: Date.now()
        });

        this.emit(DND_EVENT_TYPES.SESSION_STARTED, {
            session: this.session
        });
        return this.getCurrentSession();
    }

    evaluateTarget(targetId, data = null) {
        let session = this.requireSession();
        let target = this.targets.get(targetId);
        if (target == null) {
            throw new Error("DnD target \"" + targetId + "\" is not registered");
        }

        let decision = typeof target.accept === "function"
            ? target.accept({
                session: this.getCurrentSession(),
                targetId: targetId,
                data: data
            })
            : typeof target.canDrop === "function"
                ? target.canDrop({
                    session: this.getCurrentSession(),
                    targetId: targetId,
                    data: data
                })
                : false;

        return normalizeDecisionResult(decision, session);
    }

    updateSession({targetId = null, data = null} = {}) {
        let session = this.requireSession();
        let resolvedTargetId = typeof targetId === "string" && targetId.length > 0
            ? targetId
            : session.activeTargetId;

        if (typeof resolvedTargetId !== "string" || resolvedTargetId.length < 1) {
            return this.getCurrentSession();
        }

        return this.enterTarget(resolvedTargetId, data);
    }

    enterTarget(targetId, data = null) {
        let decision = this.evaluateTarget(targetId, data);
        if (decision.accepted) {
            this.session.activeTargetId = targetId;
            this.session.activeDecision = decision;
            this.session.state = DND_SESSION_STATES.OVER;
        } else if (this.session.activeTargetId === targetId) {
            this.session.activeTargetId = null;
            this.session.activeDecision = null;
            this.session.state = DND_SESSION_STATES.DRAGGING;
        }

        this.emit(DND_EVENT_TYPES.TARGET_ENTERED, {
            session: this.session,
            targetId: targetId,
            decision: decision
        });

        return cloneValue(decision);
    }

    leaveTarget(targetId) {
        this.requireSession();
        if (this.session.activeTargetId === targetId) {
            this.session.activeTargetId = null;
            this.session.activeDecision = null;
            this.session.state = DND_SESSION_STATES.DRAGGING;
        }

        this.emit(DND_EVENT_TYPES.TARGET_LEFT, {
            session: this.session,
            targetId: targetId
        });

        return this.getCurrentSession();
    }

    finishSession({targetId = null, data = null} = {}) {
        return this.drop(targetId, data);
    }

    drop(targetId = null, data = null) {
        let session = this.requireSession();
        let resolvedTargetId = typeof targetId === "string" && targetId.length > 0
            ? targetId
            : session.activeTargetId;

        if (typeof resolvedTargetId !== "string" || resolvedTargetId.length < 1) {
            throw new Error("DnD drop requires a target id");
        }

        let decision = this.evaluateTarget(resolvedTargetId, data);
        if (!decision.accepted) {
            return {
                accepted: false,
                targetId: resolvedTargetId,
                decision: decision,
                result: null
            };
        }

        let target = this.targets.get(resolvedTargetId);
        let result = null;
        if (target != null) {
            if (typeof target.drop === "function") {
                result = target.drop({
                    session: this.getCurrentSession(),
                    targetId: resolvedTargetId,
                    decision: decision,
                    data: data
                });
            } else if (typeof target.performDrop === "function") {
                result = target.performDrop({
                    session: this.getCurrentSession(),
                    targetId: resolvedTargetId,
                    decision: decision,
                    data: data
                });
            }
        }

        this.session.activeTargetId = resolvedTargetId;
        this.session.activeDecision = decision;
        this.session.state = DND_SESSION_STATES.DROPPED;

        let completed = {
            accepted: true,
            targetId: resolvedTargetId,
            decision: cloneValue(decision),
            result: cloneValue(result)
        };

        this.emit(DND_EVENT_TYPES.DROP_COMPLETED, {
            session: this.session,
            targetId: resolvedTargetId,
            decision: decision,
            result: result
        });

        this.completeSession();
        return completed;
    }

    cancelSession(reason = null) {
        this.requireSession();
        this.session.state = DND_SESSION_STATES.CANCELLED;
        this.emit(DND_EVENT_TYPES.SESSION_CANCELLED, {
            session: this.session,
            reason: reason
        });
        let cancelled = this.getCurrentSession();
        this.completeSession();
        return cancelled;
    }

    getCurrentSession() {
        return cloneSession(this.session);
    }

    getLastCompletedSession() {
        return cloneSession(this.lastCompletedSession);
    }

    requireSession() {
        if (this.session == null) {
            throw new Error("DnD session is not active");
        }
        return this.session;
    }

    completeSession() {
        this.lastCompletedSession = this.session != null ? this.session.clone() : null;
        this.session = null;
    }

    emit(type, data = {}) {
        let event = {
            type: type,
            runtime: this,
            session: data.session != null ? cloneSession(data.session) : this.getCurrentSession(),
            targetId: typeof data.targetId === "string" ? data.targetId : null,
            decision: cloneValue(data.decision),
            result: cloneValue(data.result),
            reason: typeof data.reason === "string" ? data.reason : null
        };

        for (let [key, listener] of this.listeners) {
            if (typeof listener === "function") {
                listener(event);
            } else if (listener != null && typeof listener.handleDnDEvent === "function") {
                listener.handleDnDEvent(event);
            }
        }
    }

}
