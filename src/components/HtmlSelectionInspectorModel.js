import ModelEvent from "./event/ModelEvent";
import {normalizeHostedPluginRef} from "./HostedPluginReference";

function hasOwn(value, propertyName) {
    return value != null
        && typeof value === "object"
        && Object.prototype.hasOwnProperty.call(value, propertyName);
}

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function sameConfigValue(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

function normalizeString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizeStringArray(value) {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.filter((item) => typeof item === "string" && item.length > 0);
}

function normalizeAttributes(value) {
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
        return {};
    }
    return cloneConfigValue(value);
}

export function normalizeHtmlSelectionNodeDescriptor(input = null) {
    if (input == null || typeof input !== "object" || Array.isArray(input)) {
        return null;
    }

    let nodeId = normalizeString(input.nodeId);
    let tagName = normalizeString(input.tagName);
    let path = normalizeStringArray(input.path);
    if (nodeId == null && tagName == null && path.length === 0) {
        return null;
    }

    return {
        nodeId: nodeId,
        tagName: tagName,
        attributes: normalizeAttributes(input.attributes),
        textContent: typeof input.textContent === "string" ? input.textContent : "",
        parentNodeId: normalizeString(input.parentNodeId),
        path: path
    };
}

export function normalizeHtmlSelectionDescriptor(input = null) {
    if (input == null || typeof input !== "object" || Array.isArray(input)) {
        return null;
    }

    let nodeDescriptor = normalizeHtmlSelectionNodeDescriptor(input.nodeDescriptor);
    let previousNodeDescriptor = normalizeHtmlSelectionNodeDescriptor(input.previousNodeDescriptor);
    return {
        nodeId: normalizeString(input.nodeId) || (nodeDescriptor != null ? nodeDescriptor.nodeId : null),
        previousNodeId: normalizeString(input.previousNodeId) ||
            (previousNodeDescriptor != null ? previousNodeDescriptor.nodeId : null),
        nodeDescriptor: nodeDescriptor,
        previousNodeDescriptor: previousNodeDescriptor,
        viewportId: normalizeString(input.viewportId),
        resourceUri: normalizeString(input.resourceUri)
    };
}

export function normalizeHtmlSelectionSurfaceTarget(input = null) {
    return normalizeHostedPluginRef(input);
}

export function createHtmlSelectionInspectorStateConfig(model = null) {
    if (model == null || typeof model.getSelectionDescriptor !== "function") {
        return null;
    }

    let result = {};
    let selectionDescriptor = model.getSelectionDescriptor();
    if (selectionDescriptor != null) {
        result.selectionDescriptor = cloneConfigValue(selectionDescriptor);
    }

    let surfaceTarget = typeof model.getSurfaceTarget === "function"
        ? model.getSurfaceTarget()
        : normalizeHtmlSelectionSurfaceTarget(model.surfaceTarget);
    if (surfaceTarget != null) {
        result.surfaceTarget = cloneConfigValue(surfaceTarget);
    }

    return Object.keys(result).length > 0 ? result : null;
}

export default class HtmlSelectionInspectorModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.selectionDescriptor = null;
        this.surfaceTarget = null;
        this.applyState(state, {silent: true});
    }

    addStateChangedListener(listener) {
        if (listener == null) {
            return false;
        }
        this.stateChangeListeners.set(listener, listener);
        return true;
    }

    removeStateChangedListener(listener) {
        return this.stateChangeListeners.delete(listener);
    }

    fireStateChanged(data, type) {
        let event = new ModelEvent(this, data, type);
        for (let [key, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    setSelectionDescriptor(selectionDescriptor = null, {silent = false} = {}) {
        let normalized = normalizeHtmlSelectionDescriptor(selectionDescriptor);
        if (sameConfigValue(this.selectionDescriptor, normalized)) {
            return false;
        }

        let oldValue = this.selectionDescriptor;
        this.selectionDescriptor = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldSelectionDescriptor: cloneConfigValue(oldValue),
                selectionDescriptor: cloneConfigValue(normalized)
            }, "SELECTION_DESCRIPTOR_CHANGED");
        }
        return true;
    }

    clearSelectionDescriptor({silent = false} = {}) {
        return this.setSelectionDescriptor(null, {silent: silent});
    }

    getSelectionDescriptor() {
        return cloneConfigValue(this.selectionDescriptor);
    }

    getSelectedNodeDescriptor() {
        let descriptor = this.selectionDescriptor;
        return descriptor != null
            ? cloneConfigValue(descriptor.nodeDescriptor)
            : null;
    }

    setSurfaceTarget(surfaceTarget = null, {silent = false} = {}) {
        let normalized = normalizeHtmlSelectionSurfaceTarget(surfaceTarget);
        if (sameConfigValue(this.surfaceTarget, normalized)) {
            return false;
        }

        let oldValue = this.surfaceTarget;
        this.surfaceTarget = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldSurfaceTarget: cloneConfigValue(oldValue),
                surfaceTarget: cloneConfigValue(normalized)
            }, "SURFACE_TARGET_CHANGED");
        }
        return true;
    }

    getSurfaceTarget() {
        return cloneConfigValue(this.surfaceTarget);
    }

    applyState(state = null, {silent = false} = {}) {
        if (state == null || typeof state !== "object" || Array.isArray(state)) {
            return false;
        }

        let changed = false;
        if (hasOwn(state, "selectionDescriptor")) {
            changed = this.setSelectionDescriptor(state.selectionDescriptor, {silent: true}) || changed;
        }
        if (hasOwn(state, "surfaceTarget")) {
            changed = this.setSurfaceTarget(state.surfaceTarget, {silent: true}) || changed;
        }

        if (changed && silent !== true) {
            this.fireStateChanged({
                state: cloneConfigValue(createHtmlSelectionInspectorStateConfig(this) || {})
            }, "STATE_CHANGED");
        }
        return changed;
    }
}
