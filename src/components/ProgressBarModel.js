import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

export const PROGRESS_BAR_VALUE_CHANGED = "PROGRESS_BAR_VALUE_CHANGED";
export const PROGRESS_BAR_RANGE_CHANGED = "PROGRESS_BAR_RANGE_CHANGED";
export const PROGRESS_BAR_LABEL_CHANGED = "PROGRESS_BAR_LABEL_CHANGED";
export const PROGRESS_BAR_INDETERMINATE_CHANGED = "PROGRESS_BAR_INDETERMINATE_CHANGED";

export function normalizeProgressBarNumber(value, fallback = 0) {
    let number = typeof value === "number" ? value : Number(value);
    return Number.isFinite(number) ? number : fallback;
}

export function normalizeProgressBarRange(input = {}) {
    let source = input != null && typeof input === "object" ? input : {};
    let min = normalizeProgressBarNumber(source.min, 0);
    let max = normalizeProgressBarNumber(source.max, 100);
    if (max < min) {
        max = min;
    }

    return {
        min: min,
        max: max
    };
}

export function normalizeProgressBarValue(value, range = {}) {
    let normalizedRange = normalizeProgressBarRange(range);
    let number = normalizeProgressBarNumber(value, normalizedRange.min);
    if (number < normalizedRange.min) {
        return normalizedRange.min;
    }
    if (number > normalizedRange.max) {
        return normalizedRange.max;
    }
    return number;
}

export function normalizeProgressBarLabel(value) {
    return typeof value === "string" ? value : "";
}

export function createProgressBarStateConfig(model = null) {
    if (model == null) {
        return null;
    }

    let state = {};
    let min = typeof model.getMin === "function" ? model.getMin() : 0;
    let max = typeof model.getMax === "function" ? model.getMax() : 100;
    let value = typeof model.getValue === "function" ? model.getValue() : 0;
    let label = typeof model.getLabel === "function" ? model.getLabel() : "";
    let indeterminate = typeof model.isIndeterminate === "function" ? model.isIndeterminate() : false;

    if (min !== 0) {
        state.min = min;
    }
    if (max !== 100) {
        state.max = max;
    }
    if (value !== 0 || min !== 0 || max !== 100) {
        state.value = value;
    }
    if (label !== "") {
        state.label = label;
    }
    if (indeterminate === true) {
        state.indeterminate = true;
    }

    return Object.keys(state).length > 0 ? state : null;
}

export default class ProgressBarModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.min = 0;
        this.max = 100;
        this.value = 0;
        this.label = "";
        this.indeterminate = false;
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

    getMin() {
        return this.min;
    }

    getMax() {
        return this.max;
    }

    getValue() {
        return this.value;
    }

    getLabel() {
        return this.label;
    }

    isIndeterminate() {
        return this.indeterminate === true;
    }

    setRange(range = {}, options = {}) {
        let normalized = normalizeProgressBarRange(range);
        let oldRange = {
            min: this.min,
            max: this.max,
            value: this.value
        };
        let nextValue = normalizeProgressBarValue(this.value, normalized);
        let changed = this.min !== normalized.min
            || this.max !== normalized.max
            || this.value !== nextValue;

        if (!changed) {
            return false;
        }

        this.min = normalized.min;
        this.max = normalized.max;
        this.value = nextValue;
        if (options.silent !== true) {
            this.fireStateChanged(PROGRESS_BAR_RANGE_CHANGED, oldRange, {
                min: this.min,
                max: this.max,
                value: this.value
            });
        }
        return true;
    }

    setValue(value, options = {}) {
        let normalized = normalizeProgressBarValue(value, {
            min: this.min,
            max: this.max
        });
        if (this.value === normalized) {
            return false;
        }

        let oldValue = this.value;
        this.value = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(PROGRESS_BAR_VALUE_CHANGED, oldValue, normalized);
        }
        return true;
    }

    setLabel(label, options = {}) {
        let normalized = normalizeProgressBarLabel(label);
        if (this.label === normalized) {
            return false;
        }

        let oldValue = this.label;
        this.label = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(PROGRESS_BAR_LABEL_CHANGED, oldValue, normalized);
        }
        return true;
    }

    setIndeterminate(indeterminate, options = {}) {
        let normalized = indeterminate === true;
        if (this.indeterminate === normalized) {
            return false;
        }

        let oldValue = this.indeterminate;
        this.indeterminate = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(PROGRESS_BAR_INDETERMINATE_CHANGED, oldValue, normalized);
        }
        return true;
    }

    applyStateConfig(state = null, options = {}) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let changed = false;
        if (hasOwn(state, "min") || hasOwn(state, "max")) {
            changed = this.setRange({
                min: hasOwn(state, "min") ? state.min : this.min,
                max: hasOwn(state, "max") ? state.max : this.max
            }, options) || changed;
        }
        if (hasOwn(state, "value")) {
            changed = this.setValue(state.value, options) || changed;
        }
        if (hasOwn(state, "label")) {
            changed = this.setLabel(state.label, options) || changed;
        }
        if (hasOwn(state, "indeterminate")) {
            changed = this.setIndeterminate(state.indeterminate, options) || changed;
        }
        return changed;
    }
}
