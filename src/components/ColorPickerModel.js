import {
    createSparseStateConfig,
    hasStateProperty,
    normalizeComponentNumber,
    normalizeComponentString
} from "./ComponentValueSupport";
import ModelEvent from "./event/ModelEvent";

export const COLOR_PICKER_DEFAULT_VALUE = "#000000";
export const COLOR_PICKER_DEFAULT_ALPHA = 1;
export const COLOR_PICKER_VALUE_CHANGED = "COLOR_PICKER_VALUE_CHANGED";
export const COLOR_PICKER_ALPHA_CHANGED = "COLOR_PICKER_ALPHA_CHANGED";
export const COLOR_PICKER_LABEL_CHANGED = "COLOR_PICKER_LABEL_CHANGED";
export const COLOR_PICKER_DISABLED_CHANGED = "COLOR_PICKER_DISABLED_CHANGED";

function normalizeHexColor(value = null) {
    if (typeof value !== "string") {
        return null;
    }

    let normalized = value.trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(normalized)) {
        return normalized;
    }
    if (/^#[0-9a-f]{3}$/.test(normalized)) {
        return "#" + normalized.charAt(1) + normalized.charAt(1)
            + normalized.charAt(2) + normalized.charAt(2)
            + normalized.charAt(3) + normalized.charAt(3);
    }
    return null;
}

export function isColorPickerValue(value) {
    return normalizeHexColor(value) != null;
}

export function normalizeColorPickerValue(value, fallback = COLOR_PICKER_DEFAULT_VALUE) {
    let normalized = normalizeHexColor(value);
    if (normalized != null) {
        return normalized;
    }

    let fallbackValue = normalizeHexColor(fallback);
    return fallbackValue != null ? fallbackValue : COLOR_PICKER_DEFAULT_VALUE;
}

export function isColorPickerAlpha(value) {
    let number = null;
    if (typeof value === "number") {
        number = value;
    } else if (typeof value === "string" && value.trim() !== "") {
        number = Number(value);
    }
    return Number.isFinite(number) && number >= 0 && number <= 1;
}

export function normalizeColorPickerAlpha(value, fallback = COLOR_PICKER_DEFAULT_ALPHA) {
    if (isColorPickerAlpha(value)) {
        return normalizeComponentNumber(value, COLOR_PICKER_DEFAULT_ALPHA);
    }

    return isColorPickerAlpha(fallback)
        ? normalizeComponentNumber(fallback, COLOR_PICKER_DEFAULT_ALPHA)
        : COLOR_PICKER_DEFAULT_ALPHA;
}

export function resolveColorPickerRgba(value, alpha = COLOR_PICKER_DEFAULT_ALPHA) {
    let hex = normalizeColorPickerValue(value);
    let normalizedAlpha = normalizeColorPickerAlpha(alpha);
    let red = parseInt(hex.slice(1, 3), 16);
    let green = parseInt(hex.slice(3, 5), 16);
    let blue = parseInt(hex.slice(5, 7), 16);
    return "rgba(" + red + ", " + green + ", " + blue + ", " + normalizedAlpha + ")";
}

export function normalizeColorPickerLabel(value) {
    return normalizeComponentString(value, "");
}

export function createColorPickerStateConfig(model = null) {
    return createSparseStateConfig(model, [{
        name: "value",
        defaultValue: COLOR_PICKER_DEFAULT_VALUE,
        get: (source) => typeof source.getValue === "function" ? source.getValue() : COLOR_PICKER_DEFAULT_VALUE
    }, {
        name: "alpha",
        defaultValue: COLOR_PICKER_DEFAULT_ALPHA,
        get: (source) => typeof source.getAlpha === "function" ? source.getAlpha() : COLOR_PICKER_DEFAULT_ALPHA
    }, {
        name: "label",
        defaultValue: "",
        get: (source) => typeof source.getLabel === "function" ? source.getLabel() : ""
    }, {
        name: "disabled",
        defaultValue: false,
        get: (source) => typeof source.isDisabled === "function" ? source.isDisabled() : false
    }]);
}

export default class ColorPickerModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.value = COLOR_PICKER_DEFAULT_VALUE;
        this.alpha = COLOR_PICKER_DEFAULT_ALPHA;
        this.label = "";
        this.disabled = false;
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

    getValue() {
        return this.value;
    }

    getLabel() {
        return this.label;
    }

    getAlpha() {
        return this.alpha;
    }

    isDisabled() {
        return this.disabled === true;
    }

    setValue(value, options = {}) {
        if (!isColorPickerValue(value)) {
            return false;
        }

        let normalized = normalizeColorPickerValue(value, this.value);
        if (this.value === normalized) {
            return false;
        }

        let oldValue = this.value;
        this.value = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(COLOR_PICKER_VALUE_CHANGED, oldValue, normalized);
        }
        return true;
    }

    setAlpha(alpha, options = {}) {
        if (!isColorPickerAlpha(alpha)) {
            return false;
        }

        let normalized = normalizeColorPickerAlpha(alpha, this.alpha);
        if (this.alpha === normalized) {
            return false;
        }

        let oldValue = this.alpha;
        this.alpha = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(COLOR_PICKER_ALPHA_CHANGED, oldValue, normalized);
        }
        return true;
    }

    setLabel(label, options = {}) {
        let normalized = normalizeColorPickerLabel(label);
        if (this.label === normalized) {
            return false;
        }

        let oldValue = this.label;
        this.label = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(COLOR_PICKER_LABEL_CHANGED, oldValue, normalized);
        }
        return true;
    }

    setDisabled(disabled, options = {}) {
        let normalized = disabled === true;
        if (this.disabled === normalized) {
            return false;
        }

        let oldValue = this.disabled;
        this.disabled = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(COLOR_PICKER_DISABLED_CHANGED, oldValue, normalized);
        }
        return true;
    }

    applyStateConfig(state = null, options = {}) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let changed = false;
        if (hasStateProperty(state, "value")) {
            changed = this.setValue(state.value, options) || changed;
        }
        if (hasStateProperty(state, "alpha")) {
            changed = this.setAlpha(state.alpha, options) || changed;
        }
        if (hasStateProperty(state, "label")) {
            changed = this.setLabel(state.label, options) || changed;
        }
        if (hasStateProperty(state, "disabled")) {
            changed = this.setDisabled(state.disabled, options) || changed;
        }
        return changed;
    }
}
