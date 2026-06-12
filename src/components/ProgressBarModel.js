import {
    createSparseStateConfig,
    hasStateProperty,
    normalizeComponentNumber,
    normalizeComponentRange,
    normalizeComponentRangeValue,
    normalizeComponentString
} from "./ComponentValueSupport";
import ModelEvent from "./event/ModelEvent";

export const PROGRESS_BAR_VALUE_CHANGED = "PROGRESS_BAR_VALUE_CHANGED";
export const PROGRESS_BAR_RANGE_CHANGED = "PROGRESS_BAR_RANGE_CHANGED";
export const PROGRESS_BAR_LABEL_CHANGED = "PROGRESS_BAR_LABEL_CHANGED";
export const PROGRESS_BAR_INDETERMINATE_CHANGED = "PROGRESS_BAR_INDETERMINATE_CHANGED";

export function normalizeProgressBarNumber(value, fallback = 0) {
    return normalizeComponentNumber(value, fallback);
}

export function normalizeProgressBarRange(input = {}) {
    return normalizeComponentRange(input, {
        min: 0,
        max: 100
    });
}

export function normalizeProgressBarValue(value, range = {}) {
    return normalizeComponentRangeValue(value, range, {
        min: 0,
        max: 100
    });
}

export function normalizeProgressBarLabel(value) {
    return normalizeComponentString(value, "");
}

export function createProgressBarStateConfig(model = null) {
    return createSparseStateConfig(model, [{
        name: "min",
        defaultValue: 0,
        get: (source) => typeof source.getMin === "function" ? source.getMin() : 0
    }, {
        name: "max",
        defaultValue: 100,
        get: (source) => typeof source.getMax === "function" ? source.getMax() : 100
    }, {
        name: "value",
        defaultValue: 0,
        get: (source) => typeof source.getValue === "function" ? source.getValue() : 0,
        include: (value, source) => {
            let min = typeof source.getMin === "function" ? source.getMin() : 0;
            let max = typeof source.getMax === "function" ? source.getMax() : 100;
            return value !== 0 || min !== 0 || max !== 100;
        }
    }, {
        name: "label",
        defaultValue: "",
        get: (source) => typeof source.getLabel === "function" ? source.getLabel() : ""
    }, {
        name: "indeterminate",
        defaultValue: false,
        get: (source) => typeof source.isIndeterminate === "function" ? source.isIndeterminate() : false
    }]);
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
        if (hasStateProperty(state, "min") || hasStateProperty(state, "max")) {
            changed = this.setRange({
                min: hasStateProperty(state, "min") ? state.min : this.min,
                max: hasStateProperty(state, "max") ? state.max : this.max
            }, options) || changed;
        }
        if (hasStateProperty(state, "value")) {
            changed = this.setValue(state.value, options) || changed;
        }
        if (hasStateProperty(state, "label")) {
            changed = this.setLabel(state.label, options) || changed;
        }
        if (hasStateProperty(state, "indeterminate")) {
            changed = this.setIndeterminate(state.indeterminate, options) || changed;
        }
        return changed;
    }
}
