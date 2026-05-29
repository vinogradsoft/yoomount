import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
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

export const MODAL_DIALOG_VARIANT_DEFAULT = "default";
export const MODAL_DIALOG_VARIANT_INFO = "info";
export const MODAL_DIALOG_VARIANT_WARNING = "warning";
export const MODAL_DIALOG_VARIANT_ERROR = "error";
export const MODAL_DIALOG_VARIANT_SUCCESS = "success";

export const MODAL_DIALOG_SIZE_SMALL = "small";
export const MODAL_DIALOG_SIZE_MEDIUM = "medium";
export const MODAL_DIALOG_SIZE_LARGE = "large";

const MODAL_DIALOG_VARIANTS = [
    MODAL_DIALOG_VARIANT_DEFAULT,
    MODAL_DIALOG_VARIANT_INFO,
    MODAL_DIALOG_VARIANT_WARNING,
    MODAL_DIALOG_VARIANT_ERROR,
    MODAL_DIALOG_VARIANT_SUCCESS
];

const MODAL_DIALOG_SIZES = [
    MODAL_DIALOG_SIZE_SMALL,
    MODAL_DIALOG_SIZE_MEDIUM,
    MODAL_DIALOG_SIZE_LARGE
];

export function normalizeModalDialogText(value) {
    return typeof value === "string" ? value : "";
}

export function normalizeModalDialogVariant(value) {
    return MODAL_DIALOG_VARIANTS.indexOf(value) !== -1
        ? value
        : MODAL_DIALOG_VARIANT_DEFAULT;
}

export function normalizeModalDialogSize(value) {
    return MODAL_DIALOG_SIZES.indexOf(value) !== -1
        ? value
        : MODAL_DIALOG_SIZE_MEDIUM;
}

export function normalizeModalDialogActionId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeModalDialogContentId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeModalDialogAction(input = null, index = 0) {
    let source = typeof input === "string"
        ? {
            id: input,
            label: input
        }
        : input;

    if (source == null || typeof source !== "object" || Array.isArray(source)) {
        return null;
    }

    let id = normalizeModalDialogActionId(source.id) || "action-" + index;
    let label = normalizeModalDialogActionId(source.label)
        || normalizeModalDialogActionId(source.title)
        || id;
    let action = {
        id: id,
        label: label,
        kind: normalizeModalDialogActionKind(source.kind),
        closeOnAction: source.closeOnAction !== false
    };

    if (source.disabled === true) {
        action.disabled = true;
    }
    if (hasOwn(source, "data")) {
        action.data = cloneConfigValue(source.data);
    }

    return action;
}

export function normalizeModalDialogActionKind(value) {
    return value === "primary" || value === "danger" || value === "secondary"
        ? value
        : "secondary";
}

export function normalizeModalDialogActions(actions = []) {
    if (!Array.isArray(actions)) {
        return [];
    }

    let seen = new Set();
    let result = [];
    for (let i = 0; i < actions.length; i++) {
        let action = normalizeModalDialogAction(actions[i], i);
        if (action == null) {
            continue;
        }
        if (seen.has(action.id)) {
            throw new Error('ModalDialog action id "' + action.id + '" must be unique');
        }
        seen.add(action.id);
        result.push(action);
    }
    return result;
}

export function createModalDialogActionStateConfig(action = null) {
    let normalized = normalizeModalDialogAction(action);
    if (normalized == null) {
        return null;
    }

    let result = {
        id: normalized.id,
        label: normalized.label
    };
    if (normalized.kind !== "secondary") {
        result.kind = normalized.kind;
    }
    if (normalized.disabled === true) {
        result.disabled = true;
    }
    if (normalized.closeOnAction === false) {
        result.closeOnAction = false;
    }
    if (hasOwn(normalized, "data")) {
        result.data = cloneConfigValue(normalized.data);
    }

    return result;
}

export function createModalDialogActionDescriptor(action = null) {
    let state = createModalDialogActionStateConfig(action);
    if (state == null) {
        return null;
    }

    return Object.assign(state, {
        kind: normalizeModalDialogActionKind(action.kind),
        disabled: action != null && action.disabled === true,
        closeOnAction: action == null || action.closeOnAction !== false
    });
}

function sameConfigValue(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

export default class ModalDialogModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.title = "";
        this.message = "";
        this.variant = MODAL_DIALOG_VARIANT_DEFAULT;
        this.size = MODAL_DIALOG_SIZE_MEDIUM;
        this.closeOnBackdrop = true;
        this.closeOnEscape = true;
        this.activeContentId = null;
        this.actions = [];
        this.applyStateConfig(state, {silent: true});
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

    fireStateChanged(type, oldValue, newValue) {
        let event = new ModelEvent(this, {
            oldValue: oldValue,
            newValue: newValue
        }, type);
        for (let [, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    getTitle() {
        return this.title;
    }

    setTitle(title, options = {}) {
        let normalized = normalizeModalDialogText(title);
        if (this.title === normalized) {
            return false;
        }
        let oldValue = this.title;
        this.title = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_TITLE_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getMessage() {
        return this.message;
    }

    setMessage(message, options = {}) {
        let normalized = normalizeModalDialogText(message);
        if (this.message === normalized) {
            return false;
        }
        let oldValue = this.message;
        this.message = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_MESSAGE_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getVariant() {
        return this.variant;
    }

    setVariant(variant, options = {}) {
        let normalized = normalizeModalDialogVariant(variant);
        if (this.variant === normalized) {
            return false;
        }
        let oldValue = this.variant;
        this.variant = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_VARIANT_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getSize() {
        return this.size;
    }

    setSize(size, options = {}) {
        let normalized = normalizeModalDialogSize(size);
        if (this.size === normalized) {
            return false;
        }
        let oldValue = this.size;
        this.size = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_SIZE_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getCloseOnBackdrop() {
        return this.closeOnBackdrop;
    }

    setCloseOnBackdrop(closeOnBackdrop, options = {}) {
        let normalized = closeOnBackdrop !== false;
        if (this.closeOnBackdrop === normalized) {
            return false;
        }
        let oldValue = this.closeOnBackdrop;
        this.closeOnBackdrop = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_CLOSE_ON_BACKDROP_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getCloseOnEscape() {
        return this.closeOnEscape;
    }

    setCloseOnEscape(closeOnEscape, options = {}) {
        let normalized = closeOnEscape !== false;
        if (this.closeOnEscape === normalized) {
            return false;
        }
        let oldValue = this.closeOnEscape;
        this.closeOnEscape = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_CLOSE_ON_ESCAPE_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getActions() {
        return this.actions.map((action) => createModalDialogActionDescriptor(action));
    }

    setActions(actions = [], options = {}) {
        let normalized = normalizeModalDialogActions(actions);
        if (sameConfigValue(this.actions, normalized)) {
            return false;
        }
        let oldValue = this.getActions();
        this.actions = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_ACTIONS_CHANGED", oldValue, this.getActions());
        }
        return true;
    }

    getAction(actionId) {
        let id = normalizeModalDialogActionId(actionId);
        if (id == null) {
            return null;
        }
        let action = this.actions.find((item) => item.id === id);
        return action == null ? null : createModalDialogActionDescriptor(action);
    }

    getActiveContentId() {
        return this.activeContentId;
    }

    setActiveContentId(contentId, options = {}) {
        let normalized = normalizeModalDialogContentId(contentId);
        if (this.activeContentId === normalized) {
            return false;
        }
        let oldValue = this.activeContentId;
        this.activeContentId = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("MODAL_DIALOG_ACTIVE_CONTENT_CHANGED", oldValue, normalized);
        }
        return true;
    }

    applyStateConfig(state = null, options = {}) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let changed = false;
        if (hasOwn(state, "title")) {
            changed = this.setTitle(state.title, options) || changed;
        }
        if (hasOwn(state, "message")) {
            changed = this.setMessage(state.message, options) || changed;
        }
        if (hasOwn(state, "variant")) {
            changed = this.setVariant(state.variant, options) || changed;
        }
        if (hasOwn(state, "size")) {
            changed = this.setSize(state.size, options) || changed;
        }
        if (hasOwn(state, "closeOnBackdrop")) {
            changed = this.setCloseOnBackdrop(state.closeOnBackdrop, options) || changed;
        }
        if (hasOwn(state, "closeOnEscape")) {
            changed = this.setCloseOnEscape(state.closeOnEscape, options) || changed;
        }
        if (hasOwn(state, "actions")) {
            changed = this.setActions(state.actions, options) || changed;
        }
        if (hasOwn(state, "activeContentId")) {
            changed = this.setActiveContentId(state.activeContentId, options) || changed;
        }
        return changed;
    }

    toStateConfig() {
        let state = {};
        if (this.title !== "") {
            state.title = this.title;
        }
        if (this.message !== "") {
            state.message = this.message;
        }
        if (this.variant !== MODAL_DIALOG_VARIANT_DEFAULT) {
            state.variant = this.variant;
        }
        if (this.size !== MODAL_DIALOG_SIZE_MEDIUM) {
            state.size = this.size;
        }
        if (this.closeOnBackdrop !== true) {
            state.closeOnBackdrop = false;
        }
        if (this.closeOnEscape !== true) {
            state.closeOnEscape = false;
        }
        if (this.activeContentId != null) {
            state.activeContentId = this.activeContentId;
        }

        let actions = this.actions
            .map((action) => createModalDialogActionStateConfig(action))
            .filter((action) => action != null);
        if (actions.length > 0) {
            state.actions = actions;
        }

        return state;
    }
}
