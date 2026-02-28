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

function handleServiceEvent(state, event) {
    let body = getDocumentBody();

    if (event.type === DND_EVENT_TYPES.SESSION_STARTED) {
        clearRegisteredTargets(state);
        syncBodyFeedback(body, {
            active: true,
            sessionState: DND_SESSION_STATES.DRAGGING
        });
        return;
    }

    if (event.type === DND_EVENT_TYPES.TARGET_ENTERED) {
        let accepted = !!(event.decision && event.decision.accepted === true);
        syncBodyFeedback(body, {
            active: true,
            accepted: accepted,
            rejected: !accepted,
            effect: accepted && event.decision ? event.decision.effect : null,
            sessionState: event.session ? event.session.state : DND_SESSION_STATES.DRAGGING,
            targetId: event.targetId
        });
        return;
    }

    if (event.type === DND_EVENT_TYPES.TARGET_LEFT) {
        let activeDecision = event.session ? event.session.activeDecision : null;
        let accepted = !!(activeDecision && activeDecision.accepted === true);
        syncBodyFeedback(body, {
            active: true,
            accepted: accepted,
            effect: accepted ? activeDecision.effect : null,
            sessionState: event.session ? event.session.state : DND_SESSION_STATES.DRAGGING,
            targetId: event.session ? event.session.activeTargetId : null
        });
        return;
    }

    if (event.type === DND_EVENT_TYPES.DROP_COMPLETED || event.type === DND_EVENT_TYPES.SESSION_CANCELLED) {
        clearRegisteredTargets(state);
        clearRegisteredDraggingSources(state);
        clearBodyFeedback(body);
    }
}

function getServiceVisualState(service) {
    let state = SERVICE_VISUAL_STATE.get(service);
    if (state != null) {
        return state;
    }

    state = {
        sourceElements: new Map(),
        targetElements: new Map()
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
            depth: 0,
            onDragEnter(event) {
                state.depth += 1;
                let decision = bridge.service.enterTarget(spec.id, {domEvent: event});
                clearTargetClasses(element);
                if (decision.accepted) {
                    element.classList.add(CSS.TARGET_ACCEPT, CSS.TARGET_OVER);
                    if (event.dataTransfer != null) {
                        event.dataTransfer.dropEffect = decision.effect;
                    }
                    event.preventDefault();
                } else {
                    element.classList.add(CSS.TARGET_REJECT);
                }
            },
            onDragOver(event) {
                let decision = bridge.service.enterTarget(spec.id, {domEvent: event});
                clearTargetClasses(element);
                if (decision.accepted) {
                    element.classList.add(CSS.TARGET_ACCEPT, CSS.TARGET_OVER);
                    if (event.dataTransfer != null) {
                        event.dataTransfer.dropEffect = decision.effect;
                    }
                    event.preventDefault();
                } else {
                    element.classList.add(CSS.TARGET_REJECT);
                }
            },
            onDragLeave() {
                state.depth = Math.max(0, state.depth - 1);
                if (state.depth > 0) {
                    return;
                }
                bridge.service.leaveTarget(spec.id);
                clearTargetClasses(element);
            },
            onDrop(event) {
                event.preventDefault();
                state.depth = 0;
                let result = bridge.service.drop(spec.id, {domEvent: event});
                clearTargetClasses(element);
                return result;
            }
        };

        element.addEventListener('dragenter', state.onDragEnter);
        element.addEventListener('dragover', state.onDragOver);
        element.addEventListener('dragleave', state.onDragLeave);
        element.addEventListener('drop', state.onDrop);
        registerElement(this.visualState.targetElements, spec.id, element);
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
        this.service.unregisterTarget(state.id);
        this.targetStates.delete(element);
        return true;
    }
}
