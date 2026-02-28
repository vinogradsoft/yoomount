import {DND_EFFECTS, DND_EVENT_TYPES, DND_SESSION_STATES} from "./DnDConstants";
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
    EFFECT_LINK: 'cmln-dnd-effect-link'
});

const SERVICE_VISUAL_STATE = new WeakMap();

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
    forEachRegisteredElement(state.targetElements, function (element) {
        clearTargetClasses(element);
    });
}

function clearRegisteredDraggingSources(state) {
    forEachRegisteredElement(state.sourceElements, function (element) {
        element.classList.remove(CSS.DRAGGING);
    });
}

function isNestedEvent(element, event) {
    let target = event != null ? event.target : null;
    return target instanceof Element && target !== element && element.contains(target);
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
        return;
    }

    if (activeEntry == null || activeEntry.decision == null) {
        syncBodyFeedback(body, {
            active: true,
            sessionState: session.state
        });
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
}

function handleServiceEvent(state, event) {
    if (event.type === DND_EVENT_TYPES.SESSION_STARTED) {
        clearRegisteredTargets(state);
        syncBodyFeedback(getDocumentBody(), {
            active: true,
            sessionState: DND_SESSION_STATES.DRAGGING
        });
        return;
    }

    if (event.type === DND_EVENT_TYPES.DROP_COMPLETED || event.type === DND_EVENT_TYPES.SESSION_CANCELLED) {
        clearRegisteredTargets(state);
        clearRegisteredDraggingSources(state);
        clearBodyFeedback(getDocumentBody());
    }
}

function getServiceVisualState(service) {
    let state = SERVICE_VISUAL_STATE.get(service);
    if (state != null) {
        return state;
    }

    state = {
        service: service,
        sourceElements: new Map(),
        targetElements: new Map(),
        targetEntries: new Map()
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

        let bridge = this;
        let state = {
            id: spec.id,
            onDragStart(event) {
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
            element: element,
            depth: 0,
            decision: null,
            onDragEnter(event) {
                if (isNestedEvent(element, event)) {
                    return;
                }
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
                if (isNestedEvent(element, event)) {
                    return;
                }
                let decision = bridge.service.enterTarget(spec.id, {domEvent: event});
                state.decision = decision;
                if (decision.accepted && event.dataTransfer != null) {
                    event.dataTransfer.dropEffect = decision.effect;
                    event.preventDefault();
                }
                syncBodyFeedbackFromState(bridge.visualState);
            },
            onDragLeave(event) {
                if (isNestedEvent(element, event)) {
                    return;
                }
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
                if (isNestedEvent(element, event)) {
                    return null;
                }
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
