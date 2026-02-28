import {DND_EFFECTS, DND_EVENT_TYPES} from "./DnDConstants";
import {getGlobalDnDService} from "./DnDGlobal";

const CSS = Object.freeze({
    SOURCE: 'cmln-dnd-source',
    DRAGGING: 'cmln-dnd-dragging',
    TARGET_ACCEPT: 'cmln-dnd-target-accept',
    TARGET_REJECT: 'cmln-dnd-target-reject',
    TARGET_OVER: 'cmln-dnd-target-over',
    FEEDBACK_ACTIVE: 'cmln-dnd-feedback-active',
    FEEDBACK_ACCEPT: 'cmln-dnd-feedback-accept',
    FEEDBACK_REJECT: 'cmln-dnd-feedback-reject',
    EFFECT_COPY: 'cmln-dnd-effect-copy',
    EFFECT_MOVE: 'cmln-dnd-effect-move',
    EFFECT_LINK: 'cmln-dnd-effect-link',
    OVERLAY: 'cmln-dnd-feedback-overlay',
    OVERLAY_SHOW: 'cmln-show',
    OVERLAY_ACCEPT: 'cmln-dnd-overlay-accept',
    OVERLAY_REJECT: 'cmln-dnd-overlay-reject',
    OVERLAY_STATUS: 'cmln-dnd-feedback-status',
    OVERLAY_META: 'cmln-dnd-feedback-meta',
    OVERLAY_SOURCE: 'cmln-dnd-feedback-source',
    OVERLAY_TARGET: 'cmln-dnd-feedback-target',
    OVERLAY_EFFECT: 'cmln-dnd-feedback-effect'
});

const SERVICE_VISUAL_STATE = new WeakMap();
const FEEDBACK_OVERLAY = {
    owner: null,
    root: null,
    status: null,
    source: null,
    target: null,
    effect: null
};
const OVERLAY_MARGIN = 16;
const OVERLAY_OFFSET = 18;

function resolveEffectAllowed(effects) {
    if (!Array.isArray(effects) || effects.length === 0) {
        return 'all';
    }
    if (effects.length === 1) {
        return effects[0];
    }

    let sorted = effects.slice().sort().join(',');
    if (sorted === 'copy,move') {
        return 'copyMove';
    }
    if (sorted === 'copy,link') {
        return 'copyLink';
    }
    if (sorted === 'link,move') {
        return 'linkMove';
    }
    return 'all';
}

function clearTargetClasses(element) {
    element.classList.remove(CSS.TARGET_ACCEPT, CSS.TARGET_REJECT, CSS.TARGET_OVER);
}

function getDocumentBody() {
    if (typeof document === 'undefined') {
        return null;
    }
    return document.body || null;
}

function registerElement(map, id, element) {
    let items = map.get(id);
    if (items == null) {
        items = new Set();
        map.set(id, items);
    }
    items.add(element);
}

function unregisterElement(map, id, element) {
    let items = map.get(id);
    if (items == null) {
        return;
    }
    items.delete(element);
    if (items.size < 1) {
        map.delete(id);
    }
}

function getRegisteredElement(map, id) {
    let items = map.get(id);
    if (items == null) {
        return null;
    }

    for (let element of items) {
        return element;
    }

    return null;
}

function forEachRegisteredElement(map, handler) {
    map.forEach(function (items) {
        items.forEach(function (element) {
            handler(element);
        });
    });
}

function clearBodyFeedbackClasses(body) {
    body.classList.remove(
        CSS.FEEDBACK_ACTIVE,
        CSS.FEEDBACK_ACCEPT,
        CSS.FEEDBACK_REJECT,
        CSS.EFFECT_COPY,
        CSS.EFFECT_MOVE,
        CSS.EFFECT_LINK
    );
}

function clearBodyFeedback(body) {
    if (body == null) {
        return;
    }

    clearBodyFeedbackClasses(body);
    delete body.dataset.cmlnDndState;
    delete body.dataset.cmlnDndEffect;
    delete body.dataset.cmlnDndTarget;
}

function clearOverlayClasses(root) {
    root.classList.remove(CSS.OVERLAY_SHOW, CSS.OVERLAY_ACCEPT, CSS.OVERLAY_REJECT);
}

function setDataValue(element, key, value) {
    if (element == null) {
        return;
    }

    if (typeof value === 'string' && value.length > 0) {
        element.dataset[key] = value;
        return;
    }

    delete element.dataset[key];
}

function getEffectLabel(effect) {
    if (effect === DND_EFFECTS.COPY) {
        return 'Copy';
    }
    if (effect === DND_EFFECTS.MOVE) {
        return 'Move';
    }
    if (effect === DND_EFFECTS.LINK) {
        return 'Link';
    }
    return '';
}

function getContentTypeLabel(type) {
    if (type === 'plugin-slot') {
        return 'Palette item';
    }
    if (type === 'tab-context') {
        return 'Tab';
    }
    if (typeof type !== 'string' || type.length < 1) {
        return 'Item';
    }

    return type;
}

function getAllowedEffectsLabel(session) {
    let items = Array.isArray(session != null ? session.allowedEffects : null)
        ? session.allowedEffects.map(getEffectLabel).filter(Boolean)
        : [];
    return items.join(', ');
}

function getRejectReasonLabel(reason) {
    if (reason === 'unsupported-target') {
        return 'Target does not accept this item';
    }
    if (reason === 'unsupported-type') {
        return 'Unsupported item type';
    }
    if (reason === 'same-source') {
        return 'Item is already here';
    }
    if (reason === 'parent-unavailable') {
        return 'Target parent is unavailable';
    }
    if (reason === 'sender-unavailable') {
        return 'Workspace sender is unavailable';
    }
    if (reason === 'effect-not-allowed') {
        return 'Effect is not allowed';
    }
    if (reason === 'effect-not-supported') {
        return 'Effect is not supported';
    }
    if (typeof reason === 'string' && reason.length > 0) {
        return reason;
    }
    return 'Not allowed';
}

function resolveFeedbackLabel(label) {
    return typeof label === 'string' && label.length > 0
        ? label
        : null;
}

function getSpecFeedbackLabel(spec, context) {
    if (spec == null || typeof spec !== 'object') {
        return null;
    }

    if (typeof spec.feedbackLabel === 'function') {
        return resolveFeedbackLabel(spec.feedbackLabel(context));
    }

    if (typeof spec.feedbackLabel === 'string') {
        return resolveFeedbackLabel(spec.feedbackLabel);
    }

    if (typeof spec.label === 'function') {
        return resolveFeedbackLabel(spec.label(context));
    }

    if (typeof spec.label === 'string') {
        return resolveFeedbackLabel(spec.label);
    }

    return null;
}

function getPayloadPrimaryLabel(session) {
    let payload = session != null ? session.payload : null;
    let data = payload != null ? payload.data : null;

    if (data != null && typeof data.label === 'string' && data.label.length > 0) {
        return data.label;
    }

    if (data != null && typeof data.pluginName === 'string' && data.pluginName.length > 0) {
        return data.pluginName;
    }

    if (payload != null && payload.meta != null && typeof payload.meta.label === 'string' && payload.meta.label.length > 0) {
        return payload.meta.label;
    }

    return null;
}

function getSourceFeedbackText(state, session) {
    let spec = state.sourceSpecs.get(session.sourceId) || null;
    let label = getSpecFeedbackLabel(spec, {
        session: session,
        payload: session.payload,
        sourceId: session.sourceId
    });
    if (label != null) {
        return label;
    }

    let baseLabel = getContentTypeLabel(session.payload != null ? session.payload.type : null);
    let primaryLabel = getPayloadPrimaryLabel(session);
    if (primaryLabel != null) {
        return baseLabel + ': ' + primaryLabel;
    }

    return baseLabel;
}

function getTargetFeedbackText(activeEntry, session) {
    if (activeEntry == null) {
        return 'Waiting for target';
    }

    let label = getSpecFeedbackLabel(activeEntry.spec, {
        session: session,
        decision: activeEntry.decision,
        targetId: activeEntry.id
    });
    if (label != null) {
        return label;
    }

    return activeEntry.id;
}

function ensureFeedbackOverlay() {
    let body = getDocumentBody();
    if (body == null) {
        return null;
    }

    if (FEEDBACK_OVERLAY.root instanceof Element && body.contains(FEEDBACK_OVERLAY.root)) {
        return FEEDBACK_OVERLAY;
    }

    let root = document.createElement('div');
    let status = document.createElement('div');
    let meta = document.createElement('div');
    let source = document.createElement('div');
    let target = document.createElement('div');
    let effect = document.createElement('div');

    root.className = CSS.OVERLAY;
    status.className = CSS.OVERLAY_STATUS;
    meta.className = CSS.OVERLAY_META;
    source.className = CSS.OVERLAY_SOURCE;
    target.className = CSS.OVERLAY_TARGET;
    effect.className = CSS.OVERLAY_EFFECT;
    meta.append(source, target, effect);
    root.append(status, meta);
    body.append(root);

    FEEDBACK_OVERLAY.root = root;
    FEEDBACK_OVERLAY.status = status;
    FEEDBACK_OVERLAY.source = source;
    FEEDBACK_OVERLAY.target = target;
    FEEDBACK_OVERLAY.effect = effect;
    return FEEDBACK_OVERLAY;
}

function clearFeedbackOverlay(owner = null) {
    let overlay = ensureFeedbackOverlay();
    if (overlay == null) {
        return;
    }

    if (owner != null && overlay.owner != null && overlay.owner !== owner) {
        return;
    }

    overlay.owner = null;
    clearOverlayClasses(overlay.root);
    setDataValue(overlay.root, 'cmlnDndState', null);
    setDataValue(overlay.root, 'cmlnDndEffect', null);
    setDataValue(overlay.root, 'cmlnDndTarget', null);
    setDataValue(overlay.root, 'cmlnDndSourceType', null);
    setDataValue(overlay.root, 'cmlnDndPosition', null);
    overlay.root.style.left = '';
    overlay.root.style.top = '';
    overlay.status.textContent = '';
    overlay.source.textContent = '';
    overlay.target.textContent = '';
    overlay.effect.textContent = '';
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}

function getOverlaySize(root) {
    return {
        width: Math.max(root.offsetWidth || 0, 180),
        height: Math.max(root.offsetHeight || 0, 80)
    };
}

function setOverlayPosition(root, left, top) {
    root.style.left = Math.round(left) + 'px';
    root.style.top = Math.round(top) + 'px';
}

function getOverlayBounds(size) {
    let width = size.width + OVERLAY_MARGIN * 2;
    let height = size.height + OVERLAY_MARGIN * 2;

    if (typeof window !== 'undefined') {
        width = Math.max(
            width,
            Number(window.innerWidth) || 0,
            document.documentElement ? Number(document.documentElement.clientWidth) || 0 : 0
        );
        height = Math.max(
            height,
            Number(window.innerHeight) || 0,
            document.documentElement ? Number(document.documentElement.clientHeight) || 0 : 0
        );
    }

    return {
        minLeft: OVERLAY_MARGIN,
        minTop: OVERLAY_MARGIN,
        maxLeft: Math.max(OVERLAY_MARGIN, width - size.width - OVERLAY_MARGIN),
        maxTop: Math.max(OVERLAY_MARGIN, height - size.height - OVERLAY_MARGIN)
    };
}

function positionOverlayDocked(root) {
    let size = getOverlaySize(root);
    let bounds = getOverlayBounds(size);
    setOverlayPosition(root, bounds.maxLeft, bounds.maxTop);
    return 'dock';
}

function positionOverlayAtPoint(root, point) {
    if (point == null) {
        return positionOverlayDocked(root);
    }

    let size = getOverlaySize(root);
    let bounds = getOverlayBounds(size);
    let left = clamp(point.x + OVERLAY_OFFSET, bounds.minLeft, bounds.maxLeft);
    let top = clamp(point.y + OVERLAY_OFFSET, bounds.minTop, bounds.maxTop);
    setOverlayPosition(root, left, top);
    return 'cursor';
}

function positionOverlayAtElement(root, element, mode) {
    if (!(element instanceof Element)) {
        return positionOverlayDocked(root);
    }

    let rect = element.getBoundingClientRect();
    let size = getOverlaySize(root);
    let bounds = getOverlayBounds(size);
    let left = rect.right + OVERLAY_OFFSET;
    let top = rect.top;

    if (left > bounds.maxLeft) {
        left = rect.left - size.width - OVERLAY_OFFSET;
    }
    if (left < bounds.minLeft) {
        left = rect.left + (rect.width / 2) - (size.width / 2);
    }

    left = clamp(left, bounds.minLeft, bounds.maxLeft);
    top = clamp(top, bounds.minTop, bounds.maxTop);
    setOverlayPosition(root, left, top);
    return mode;
}

function updatePointerFromEvent(state, event) {
    if (event == null) {
        return;
    }

    let x = Number(event.clientX);
    let y = Number(event.clientY);

    if (Number.isFinite(x) && Number.isFinite(y)) {
        state.lastPointer = {x: x, y: y};
    }
}

function applyBodyEffectClass(body, effect) {
    if (effect === DND_EFFECTS.COPY) {
        body.classList.add(CSS.EFFECT_COPY);
        return;
    }
    if (effect === DND_EFFECTS.MOVE) {
        body.classList.add(CSS.EFFECT_MOVE);
        return;
    }
    if (effect === DND_EFFECTS.LINK) {
        body.classList.add(CSS.EFFECT_LINK);
    }
}

function syncBodyFeedback(body, {
    active = false,
    accepted = false,
    rejected = false,
    effect = null,
    sessionState = null,
    targetId = null
} = {}) {
    if (body == null) {
        return;
    }

    clearBodyFeedbackClasses(body);

    if (active) {
        body.classList.add(CSS.FEEDBACK_ACTIVE);
    }

    if (accepted) {
        body.classList.add(CSS.FEEDBACK_ACCEPT);
    } else if (rejected) {
        body.classList.add(CSS.FEEDBACK_REJECT);
    }

    if (typeof sessionState === 'string' && sessionState.length > 0) {
        body.dataset.cmlnDndState = sessionState;
    } else {
        delete body.dataset.cmlnDndState;
    }

    if (typeof targetId === 'string' && targetId.length > 0) {
        body.dataset.cmlnDndTarget = targetId;
    } else {
        delete body.dataset.cmlnDndTarget;
    }

    if (typeof effect === 'string' && effect.length > 0 && effect !== DND_EFFECTS.NONE) {
        body.dataset.cmlnDndEffect = effect;
        applyBodyEffectClass(body, effect);
    } else {
        delete body.dataset.cmlnDndEffect;
    }
}

function clearRegisteredTargets(state) {
    state.targetEntries.forEach(function (entry) {
        entry.depth = 0;
        entry.decision = null;
        clearTargetClasses(entry.element);
    });
}

function clearRegisteredDraggingSources(state) {
    forEachRegisteredElement(state.sourceElements, function (element) {
        element.classList.remove(CSS.DRAGGING);
    });
}

function resolveEventElementTarget(event) {
    let target = event != null ? event.target : null;
    if (target instanceof Element) {
        return target;
    }
    return target != null && target.parentElement instanceof Element
        ? target.parentElement
        : null;
}

function isNestedTargetEvent(state, element, event) {
    let target = resolveEventElementTarget(event);
    if (!(target instanceof Element) || target === element || !element.contains(target)) {
        return false;
    }

    let current = target;
    while (current instanceof Element && current !== element) {
        if (state.targetEntries.has(current)) {
            return true;
        }
        current = current.parentElement;
    }

    return false;
}

function getHoveredTargetEntries(state) {
    let items = [];

    state.targetEntries.forEach(function (entry) {
        if (entry.depth > 0) {
            items.push(entry);
        }
    });

    return items;
}

function getDeepestEntry(entries) {
    let active = null;

    for (let i = 0; i < entries.length; i++) {
        let entry = entries[i];
        if (active == null) {
            active = entry;
            continue;
        }

        if (active.element.contains(entry.element)) {
            active = entry;
        }
    }

    return active;
}

function getPreferredHoveredEntry(state) {
    let hovered = getHoveredTargetEntries(state);
    if (hovered.length < 1) {
        return null;
    }

    let accepted = hovered.filter(function (entry) {
        return entry.decision != null && entry.decision.accepted === true;
    });

    if (accepted.length > 0) {
        return getDeepestEntry(accepted);
    }

    return getDeepestEntry(hovered);
}

function syncTargetClasses(state) {
    let activeEntry = getPreferredHoveredEntry(state);

    state.targetEntries.forEach(function (entry) {
        clearTargetClasses(entry.element);
        if (entry !== activeEntry || entry.decision == null) {
            return;
        }

        if (entry.decision.accepted) {
            entry.element.classList.add(CSS.TARGET_ACCEPT, CSS.TARGET_OVER);
            return;
        }

        entry.element.classList.add(CSS.TARGET_REJECT);
    });

    return activeEntry;
}

function syncBodyFeedbackFromState(state) {
    let body = getDocumentBody();
    let session = state.service.getSession();
    let activeEntry = syncTargetClasses(state);

    if (session == null) {
        clearBodyFeedback(body);
        clearFeedbackOverlay(state);
        return;
    }

    if (activeEntry == null || activeEntry.decision == null) {
        syncBodyFeedback(body, {
            active: true,
            sessionState: session.state
        });
        syncFeedbackOverlay(state, session, null);
        return;
    }

    syncBodyFeedback(body, {
        active: true,
        accepted: activeEntry.decision.accepted === true,
        rejected: activeEntry.decision.accepted !== true,
        effect: activeEntry.decision.accepted === true ? activeEntry.decision.effect : null,
        sessionState: session.state,
        targetId: activeEntry.id
    });
    syncFeedbackOverlay(state, session, activeEntry);
}

function syncFeedbackOverlay(state, session, activeEntry) {
    let overlay = ensureFeedbackOverlay();
    if (overlay == null) {
        return;
    }

    let decision = activeEntry != null ? activeEntry.decision : null;
    let accepted = decision != null && decision.accepted === true;
    let rejected = decision != null && decision.accepted !== true;

    overlay.owner = state;
    clearOverlayClasses(overlay.root);
    overlay.root.classList.add(CSS.OVERLAY_SHOW);
    if (accepted) {
        overlay.root.classList.add(CSS.OVERLAY_ACCEPT);
    } else if (rejected) {
        overlay.root.classList.add(CSS.OVERLAY_REJECT);
    }

    setDataValue(overlay.root, 'cmlnDndState', session.state);
    setDataValue(overlay.root, 'cmlnDndEffect', accepted ? decision.effect : null);
    setDataValue(overlay.root, 'cmlnDndTarget', activeEntry != null ? activeEntry.id : null);
    setDataValue(overlay.root, 'cmlnDndSourceType', session.payload != null ? session.payload.type : null);

    overlay.status.textContent = accepted
        ? 'Ready to drop'
        : rejected
            ? 'Drop blocked'
            : 'Dragging';
    overlay.source.textContent = getSourceFeedbackText(state, session);
    overlay.target.textContent = getTargetFeedbackText(activeEntry, session);
    overlay.effect.textContent = accepted
        ? getEffectLabel(decision.effect)
        : rejected
            ? getRejectReasonLabel(decision.reason)
            : getAllowedEffectsLabel(session);

    let positionMode = null;
    if (state.lastPointer != null) {
        positionMode = positionOverlayAtPoint(overlay.root, state.lastPointer);
    } else if (activeEntry != null) {
        positionMode = positionOverlayAtElement(overlay.root, activeEntry.element, 'target');
    } else {
        let sourceElement = getRegisteredElement(state.sourceElements, session.sourceId);
        positionMode = sourceElement != null
            ? positionOverlayAtElement(overlay.root, sourceElement, 'source')
            : positionOverlayDocked(overlay.root);
    }

    setDataValue(overlay.root, 'cmlnDndPosition', positionMode);
}

function handleServiceEvent(state, event) {
    if (event.type === DND_EVENT_TYPES.SESSION_STARTED) {
        clearRegisteredTargets(state);
        syncBodyFeedbackFromState(state);
        return;
    }

    if (event.type === DND_EVENT_TYPES.DROP_COMPLETED || event.type === DND_EVENT_TYPES.SESSION_CANCELLED) {
        clearRegisteredTargets(state);
        clearRegisteredDraggingSources(state);
        state.lastPointer = null;
        clearBodyFeedback(getDocumentBody());
        clearFeedbackOverlay(state);
    }
}

function getServiceVisualState(service) {
    let state = SERVICE_VISUAL_STATE.get(service);
    if (state != null) {
        return state;
    }

    state = {
        service: service,
        sourceSpecs: new Map(),
        sourceElements: new Map(),
        targetElements: new Map(),
        targetEntries: new Map(),
        lastPointer: null
    };

    state.listener = function (event) {
        handleServiceEvent(state, event);
    };

    service.addStateListener(state.listener);
    SERVICE_VISUAL_STATE.set(service, state);
    return state;
}

export default class DnDDomBridge {

    constructor(service = getGlobalDnDService()) {
        this.service = service;
        this.visualState = getServiceVisualState(service);
        this.sourceStates = new WeakMap();
        this.targetStates = new WeakMap();
    }

    attachSource(element, source) {
        if (!(element instanceof Element)) {
            return null;
        }

        this.detachSource(element);

        let spec = source != null && typeof source.getDnDSourceSpec === 'function'
            ? source.getDnDSourceSpec()
            : source;
        if (spec == null || typeof spec !== 'object') {
            return null;
        }

        this.service.registerSource(spec);
        this.visualState.sourceSpecs.set(spec.id, spec);

        let bridge = this;
        let state = {
            id: spec.id,
            onDragStart(event) {
                updatePointerFromEvent(bridge.visualState, event);
                let session = bridge.service.beginDrag({sourceId: spec.id});
                element.classList.add(CSS.DRAGGING);
                if (event.dataTransfer != null) {
                    event.dataTransfer.effectAllowed = resolveEffectAllowed(session.allowedEffects);
                    try {
                        event.dataTransfer.setData('text/plain', spec.id);
                    } catch (error) {
                    }
                }
            },
            onDragEnd() {
                bridge.visualState.lastPointer = null;
                element.classList.remove(CSS.DRAGGING);
                if (bridge.service.getSession() != null) {
                    bridge.service.cancel('drag-end');
                }
            }
        };

        element.setAttribute('draggable', 'true');
        element.classList.add(CSS.SOURCE);
        element.addEventListener('dragstart', state.onDragStart);
        element.addEventListener('dragend', state.onDragEnd);
        registerElement(this.visualState.sourceElements, spec.id, element);
        this.sourceStates.set(element, state);
        return spec.id;
    }

    detachSource(element) {
        let state = this.sourceStates.get(element);
        if (!state) {
            return false;
        }

        element.removeEventListener('dragstart', state.onDragStart);
        element.removeEventListener('dragend', state.onDragEnd);
        element.removeAttribute('draggable');
        element.classList.remove(CSS.SOURCE, CSS.DRAGGING);
        unregisterElement(this.visualState.sourceElements, state.id, element);
        this.visualState.sourceSpecs.delete(state.id);
        this.service.unregisterSource(state.id);
        this.sourceStates.delete(element);
        return true;
    }

    attachTarget(element, target) {
        if (!(element instanceof Element)) {
            return null;
        }

        this.detachTarget(element);

        let spec = target != null && typeof target.getDnDTargetSpec === 'function'
            ? target.getDnDTargetSpec()
            : target;
        if (spec == null || typeof spec !== 'object') {
            return null;
        }

        this.service.registerTarget(spec);

        let bridge = this;
        let state = {
            id: spec.id,
            spec: spec,
            element: element,
            depth: 0,
            decision: null,
            onDragEnter(event) {
                if (isNestedTargetEvent(bridge.visualState, element, event)) {
                    return;
                }
                updatePointerFromEvent(bridge.visualState, event);
                state.depth += 1;
                let decision = bridge.service.enterTarget(spec.id, {domEvent: event});
                state.decision = decision;
                if (decision.accepted && event.dataTransfer != null) {
                    event.dataTransfer.dropEffect = decision.effect;
                    event.preventDefault();
                }
                syncBodyFeedbackFromState(bridge.visualState);
            },
            onDragOver(event) {
                if (isNestedTargetEvent(bridge.visualState, element, event)) {
                    return;
                }
                updatePointerFromEvent(bridge.visualState, event);
                let decision = bridge.service.enterTarget(spec.id, {domEvent: event});
                state.decision = decision;
                if (decision.accepted && event.dataTransfer != null) {
                    event.dataTransfer.dropEffect = decision.effect;
                    event.preventDefault();
                }
                syncBodyFeedbackFromState(bridge.visualState);
            },
            onDragLeave(event) {
                if (isNestedTargetEvent(bridge.visualState, element, event)) {
                    return;
                }
                updatePointerFromEvent(bridge.visualState, event);
                state.depth = Math.max(0, state.depth - 1);
                if (state.depth > 0) {
                    return;
                }
                bridge.service.leaveTarget(spec.id);
                state.decision = null;

                let nextActive = getPreferredHoveredEntry(bridge.visualState);
                if (nextActive != null) {
                    let nextDecision = bridge.service.enterTarget(nextActive.id, {
                        domEvent: event,
                        rebalance: true
                    });
                    nextActive.decision = nextDecision;
                }

                syncBodyFeedbackFromState(bridge.visualState);
            },
            onDrop(event) {
                if (isNestedTargetEvent(bridge.visualState, element, event)) {
                    return null;
                }
                updatePointerFromEvent(bridge.visualState, event);
                event.preventDefault();
                state.depth = 0;
                let result = bridge.service.drop(spec.id, {domEvent: event});
                state.decision = null;
                syncBodyFeedbackFromState(bridge.visualState);
                return result;
            }
        };

        element.addEventListener('dragenter', state.onDragEnter);
        element.addEventListener('dragover', state.onDragOver);
        element.addEventListener('dragleave', state.onDragLeave);
        element.addEventListener('drop', state.onDrop);
        registerElement(this.visualState.targetElements, spec.id, element);
        this.visualState.targetEntries.set(element, state);
        this.targetStates.set(element, state);
        return spec.id;
    }

    detachTarget(element) {
        let state = this.targetStates.get(element);
        if (!state) {
            return false;
        }

        element.removeEventListener('dragenter', state.onDragEnter);
        element.removeEventListener('dragover', state.onDragOver);
        element.removeEventListener('dragleave', state.onDragLeave);
        element.removeEventListener('drop', state.onDrop);
        clearTargetClasses(element);
        unregisterElement(this.visualState.targetElements, state.id, element);
        this.visualState.targetEntries.delete(element);
        this.service.unregisterTarget(state.id);
        this.targetStates.delete(element);
        return true;
    }
}
