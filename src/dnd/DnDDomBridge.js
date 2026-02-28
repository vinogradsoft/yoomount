import {DND_EFFECTS} from "./DnDConstants";
import {getGlobalDnDService} from "./DnDGlobal";

const CSS = Object.freeze({
    SOURCE: 'cmln-dnd-source',
    DRAGGING: 'cmln-dnd-dragging',
    TARGET_ACCEPT: 'cmln-dnd-target-accept',
    TARGET_REJECT: 'cmln-dnd-target-reject',
    TARGET_OVER: 'cmln-dnd-target-over'
});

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

export default class DnDDomBridge {

    constructor(service = getGlobalDnDService()) {
        this.service = service;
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
        this.service.unregisterTarget(state.id);
        this.targetStates.delete(element);
        return true;
    }
}
