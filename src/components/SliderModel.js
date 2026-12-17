import {
    createSparseStateConfig,
    hasStateProperty,
    normalizeComponentNumber,
    normalizeComponentPositiveNumber,
    normalizeComponentRange,
    normalizeComponentRangeValue,
    normalizeComponentString
} from "./ComponentValueSupport";
import ModelEvent from "./event/ModelEvent";

export const SLIDER_VALUE_CHANGED = "SLIDER_VALUE_CHANGED";
export const SLIDER_RANGE_CHANGED = "SLIDER_RANGE_CHANGED";
export const SLIDER_LABEL_CHANGED = "SLIDER_LABEL_CHANGED";
export const SLIDER_DISABLED_CHANGED = "SLIDER_DISABLED_CHANGED";

export function normalizeSliderNumber(value, fallback = 0) {
    return normalizeComponentNumber(value, fallback);
}

export function normalizeSliderStep(value, fallback = 1) {
    return normalizeComponentPositiveNumber(value, fallback);
}

export function normalizeSliderRange(input = {}) {
    return normalizeComponentRange(input, {
        min: 0,
        max: 100,
        step: 1
    });
}

export function normalizeSliderValue(value, range = {}) {
    let normalizedRange = normalizeSliderRange(range);
    let {min, max, step} = normalizedRange;
    let bounded = normalizeComponentRangeValue(value, normalizedRange);
    let steps = (bounded - min) / step;
    let maxSteps = (max - min) / step;
    if (!Number.isFinite(maxSteps)) {
        return bounded;
    }
    // Decimal step boundaries can fall just below an integer or a half in binary floats.
    let tolerance = (number) => Number.EPSILON * Math.max(1, Math.abs(number)) * 2;
    let index = Math.min(Math.round(steps + tolerance(steps)), Math.floor(maxSteps + tolerance(maxSteps)));
    let precision = Math.min(100, Math.max(decimalPlaces(min), decimalPlaces(step)));
    return Number((min + index * step).toFixed(precision));
}

function decimalPlaces(value) {
    let [coefficient, exponent = "0"] = String(value).split("e");
    return Math.max(0, (coefficient.split(".")[1] || "").length - Number(exponent));
}

export function normalizeSliderLabel(value) {
    return normalizeComponentString(value, "");
}

export function createSliderStateConfig(model = null) {
    return createSparseStateConfig(model, [{
        name: "min",
        defaultValue: 0,
        get: (source) => typeof source.getMin === "function" ? source.getMin() : 0
    }, {
        name: "max",
        defaultValue: 100,
        get: (source) => typeof source.getMax === "function" ? source.getMax() : 100
    }, {
        name: "step",
        defaultValue: 1,
        get: (source) => typeof source.getStep === "function" ? source.getStep() : 1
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
        name: "disabled",
        defaultValue: false,
        get: (source) => typeof source.isDisabled === "function" ? source.isDisabled() : false
    }]);
}

export default class SliderModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.min = 0;
        this.max = 100;
        this.step = 1;
        this.value = 0;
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

    getMin() {
        return this.min;
    }

    getMax() {
        return this.max;
    }

    getStep() {
        return this.step;
    }

    getValue() {
        return this.value;
    }

    getLabel() {
        return this.label;
    }

    isDisabled() {
        return this.disabled === true;
    }

    setRange(range = {}, options = {}) {
        let normalized = normalizeSliderRange(range);
        let oldRange = {
            min: this.min,
            max: this.max,
            step: this.step,
            value: this.value
        };
        let nextValue = normalizeSliderValue(this.value, normalized);
        let changed = this.min !== normalized.min
            || this.max !== normalized.max
            || this.step !== normalized.step
            || this.value !== nextValue;

        if (!changed) {
            return false;
        }

        this.min = normalized.min;
        this.max = normalized.max;
        this.step = normalized.step;
        this.value = nextValue;

        if (options.silent !== true) {
            this.fireStateChanged(SLIDER_RANGE_CHANGED, oldRange, {
                min: this.min,
                max: this.max,
                step: this.step,
                value: this.value
            });
        }
        return true;
    }

    setValue(value, options = {}) {
        let normalized = normalizeSliderValue(value, {
            min: this.min,
            max: this.max,
            step: this.step
        });
        if (this.value === normalized) {
            return false;
        }

        let oldValue = this.value;
        this.value = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(SLIDER_VALUE_CHANGED, oldValue, normalized);
        }
        return true;
    }

    setLabel(label, options = {}) {
        let normalized = normalizeSliderLabel(label);
        if (this.label === normalized) {
            return false;
        }

        let oldValue = this.label;
        this.label = normalized;
        if (options.silent !== true) {
            this.fireStateChanged(SLIDER_LABEL_CHANGED, oldValue, normalized);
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
            this.fireStateChanged(SLIDER_DISABLED_CHANGED, oldValue, normalized);
        }
        return true;
    }

    applyStateConfig(state = null, options = {}) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let changed = false;
        if (hasStateProperty(state, "min") || hasStateProperty(state, "max") || hasStateProperty(state, "step")) {
            changed = this.setRange({
                min: hasStateProperty(state, "min") ? state.min : this.min,
                max: hasStateProperty(state, "max") ? state.max : this.max,
                step: hasStateProperty(state, "step") ? state.step : this.step
            }, options) || changed;
        }
        if (hasStateProperty(state, "value")) {
            changed = this.setValue(state.value, options) || changed;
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
