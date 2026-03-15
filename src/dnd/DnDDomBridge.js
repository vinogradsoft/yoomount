import {DND_EFFECTS, DND_EVENT_TYPES} from "./DnDConstants";
import DnDFeedbackRenderer from "./DnDFeedbackRenderer";
import DnDPreviewProjector from "./DnDPreviewProjector";

const CSS = Object.freeze({
    OVERLAY: 'cmln-dnd-feedback-overlay',
    OVERLAY_STATUS: 'cmln-dnd-feedback-status',
    OVERLAY_META: 'cmln-dnd-feedback-meta',
    OVERLAY_SOURCE: 'cmln-dnd-feedback-source',
    OVERLAY_TARGET: 'cmln-dnd-feedback-target',
    OVERLAY_EFFECT: 'cmln-dnd-feedback-effect'
});

const ROLE = Object.freeze({
    OVERLAY: 'dnd-feedback-overlay',
    OVERLAY_STATUS: 'dnd-feedback-status',
    OVERLAY_META: 'dnd-feedback-meta',
    OVERLAY_SOURCE: 'dnd-feedback-source',
    OVERLAY_TARGET: 'dnd-feedback-target',
    OVERLAY_EFFECT: 'dnd-feedback-effect'
});

const ATTR = Object.freeze({
    SOURCE_ATTACHED: 'data-ym-dnd-source-attached',
    SOURCE_STATE: 'data-ym-dnd-source-state',
    TARGET_ACCEPT: 'data-ym-dnd-target-accept',
    TARGET_REJECT: 'data-ym-dnd-target-reject',
    TARGET_OVER: 'data-ym-dnd-target-over',
    FEEDBACK_ACTIVE: 'data-ym-dnd-feedback-active',
    FEEDBACK_ACCEPT: 'data-ym-dnd-feedback-accept',
    FEEDBACK_REJECT: 'data-ym-dnd-feedback-reject',
    FEEDBACK_STATE: 'data-ym-dnd-state',
    FEEDBACK_EFFECT: 'data-ym-dnd-effect',
    FEEDBACK_TARGET: 'data-ym-dnd-target',
    OVERLAY_OPEN: 'data-ym-state-open',
    OVERLAY_ACCEPT: 'data-ym-dnd-overlay-accept',
    OVERLAY_REJECT: 'data-ym-dnd-overlay-reject',
    OVERLAY_SOURCE_TYPE: 'data-ym-dnd-source-type',
    OVERLAY_POSITION: 'data-ym-dnd-position'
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
let TRANSPARENT_DRAG_IMAGE = null;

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

function setAttrFlag(element, name, enabled) {
    if (element == null) {
        return;
    }
    if (enabled) {
        element.setAttribute(name, 'true');
    } else {
        element.removeAttribute(name);
    }
}

function clearTargetClasses(element) {
    if (element == null) {
        return;
    }
    element.removeAttribute(ATTR.TARGET_ACCEPT);
    element.removeAttribute(ATTR.TARGET_REJECT);
    element.removeAttribute(ATTR.TARGET_OVER);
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

function clearOverlayClasses(root) {
    if (root == null) {
        return;
    }
    root.removeAttribute(ATTR.OVERLAY_OPEN);
    root.removeAttribute(ATTR.OVERLAY_ACCEPT);
    root.removeAttribute(ATTR.OVERLAY_REJECT);
}

function setDataValue(element, key, value) {
    if (element == null) {
        return;
    }

    if (typeof value === 'string' && value.length > 0) {
        element.setAttribute(key, value);
        return;
    }

    element.removeAttribute(key);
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

function getTransparentDragImage() {
    if (TRANSPARENT_DRAG_IMAGE instanceof HTMLCanvasElement) {
        return TRANSPARENT_DRAG_IMAGE;
    }

    if (typeof document === "undefined") {
        return null;
    }

    let canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    TRANSPARENT_DRAG_IMAGE = canvas;
    return TRANSPARENT_DRAG_IMAGE;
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

    if (data != null && typeof data.pluginId === 'string' && data.pluginId.length > 0) {
        return data.pluginId;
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
    root.setAttribute('data-ym-role', ROLE.OVERLAY);
    status.setAttribute('data-ym-role', ROLE.OVERLAY_STATUS);
    meta.setAttribute('data-ym-role', ROLE.OVERLAY_META);
    source.setAttribute('data-ym-role', ROLE.OVERLAY_SOURCE);
    target.setAttribute('data-ym-role', ROLE.OVERLAY_TARGET);
    effect.setAttribute('data-ym-role', ROLE.OVERLAY_EFFECT);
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
    setDataValue(overlay.root, ATTR.FEEDBACK_STATE, null);
    setDataValue(overlay.root, ATTR.FEEDBACK_EFFECT, null);
    setDataValue(overlay.root, ATTR.FEEDBACK_TARGET, null);
    setDataValue(overlay.root, ATTR.OVERLAY_SOURCE_TYPE, null);
    setDataValue(overlay.root, ATTR.OVERLAY_POSITION, null);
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

function clearRegisteredTargets(state) {
    state.targetEntries.forEach(function (entry) {
        entry.depth = 0;
        entry.decision = null;
        clearTargetClasses(entry.element);
    });
}

function clearTargetEntry(entry) {
    if (entry == null) {
        return;
    }

    entry.depth = 0;
    entry.decision = null;
    clearTargetClasses(entry.element);
}

function clearRegisteredDraggingSources(state) {
    forEachRegisteredElement(state.sourceElements, function (element) {
        element.removeAttribute(ATTR.SOURCE_STATE);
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

function markActiveHoveredEntry(state, activeEntry) {
    state.targetEntries.forEach(function (entry) {
        if (entry === activeEntry) {
            entry.depth = 1;
            return;
        }

        clearTargetEntry(entry);
    });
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
    return activeEntry;
}

function syncBodyFeedbackFromState(state) {
    let session = state.service.getCurrentSession();
    let activeEntry = syncTargetClasses(state);
    state.previewProjector.render({
        session: session,
        activeEntry: activeEntry,
        sourceElements: state.sourceElements,
        targetEntries: Array.from(state.targetEntries.values())
    });
    state.feedbackRenderer.render({
        session: session,
        activeEntry: activeEntry,
        targetEntries: Array.from(state.targetEntries.values())
    });

    if (session == null) {
        clearFeedbackOverlay(state);
        return;
    }

    if (activeEntry == null || activeEntry.decision == null) {
        syncFeedbackOverlay(state, session, null);
        return;
    }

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
    setAttrFlag(overlay.root, ATTR.OVERLAY_OPEN, true);
    if (accepted) {
        setAttrFlag(overlay.root, ATTR.OVERLAY_ACCEPT, true);
    } else if (rejected) {
        setAttrFlag(overlay.root, ATTR.OVERLAY_REJECT, true);
    }

    setDataValue(overlay.root, ATTR.FEEDBACK_STATE, session.state);
    setDataValue(overlay.root, ATTR.FEEDBACK_EFFECT, accepted ? decision.effect : null);
    setDataValue(overlay.root, ATTR.FEEDBACK_TARGET, activeEntry != null ? activeEntry.id : null);
    setDataValue(overlay.root, ATTR.OVERLAY_SOURCE_TYPE, session.payload != null ? session.payload.type : null);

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

    setDataValue(overlay.root, ATTR.OVERLAY_POSITION, positionMode);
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
        state.feedbackRenderer.clear({
            targetEntries: Array.from(state.targetEntries.values())
        });
        state.previewProjector.clear();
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
        lastPointer: null,
        feedbackRenderer: new DnDFeedbackRenderer({
            resolveBody: getDocumentBody
        }),
        previewProjector: new DnDPreviewProjector()
    };

    state.listener = function (event) {
        handleServiceEvent(state, event);
    };

    service.addStateListener(state.listener);
    SERVICE_VISUAL_STATE.set(service, state);
    return state;
}

export default class DnDDomBridge {

    constructor(service) {
        if (service == null
            || typeof service.registerSource !== "function"
            || typeof service.registerTarget !== "function"
            || typeof service.addStateListener !== "function") {
            throw new Error("DnDDomBridge requires a DnDRuntime-like service");
        }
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

        let spec = source;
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
                let session = bridge.service.startSession({sourceId: spec.id});
                setDataValue(element, ATTR.SOURCE_STATE, 'dragging');
                if (event.dataTransfer != null) {
                    event.dataTransfer.effectAllowed = resolveEffectAllowed(session.allowedEffects);
                    let dragImage = getTransparentDragImage();
                    if (dragImage != null && typeof event.dataTransfer.setDragImage === "function") {
                        try {
                            event.dataTransfer.setDragImage(dragImage, 0, 0);
                        } catch (error) {
                        }
                    }
                    try {
                        event.dataTransfer.setData('text/plain', spec.id);
                    } catch (error) {
                    }
                }
            },
            onDragEnd() {
                bridge.visualState.lastPointer = null;
                element.removeAttribute(ATTR.SOURCE_STATE);
                if (bridge.service.getCurrentSession() != null) {
                    bridge.service.cancelSession('drag-end');
                }
            }
        };

        element.setAttribute('draggable', 'true');
        setAttrFlag(element, ATTR.SOURCE_ATTACHED, true);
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
        element.removeAttribute(ATTR.SOURCE_ATTACHED);
        element.removeAttribute(ATTR.SOURCE_STATE);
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

        let spec = target != null && typeof target.toTargetSpec === 'function'
            ? target.toTargetSpec()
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
                markActiveHoveredEntry(bridge.visualState, state);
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
                markActiveHoveredEntry(bridge.visualState, state);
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
