import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

export const SLIDER_VALUE_CHANGED = "SLIDER_VALUE_CHANGED";
export const SLIDER_RANGE_CHANGED = "SLIDER_RANGE_CHANGED";
export const SLIDER_LABEL_CHANGED = "SLIDER_LABEL_CHANGED";
export const SLIDER_DISABLED_CHANGED = "SLIDER_DISABLED_CHANGED";

export function normalizeSliderNumber(value, fallback = 0) {
    let number = typeof value === "number" ? value : Number(value);
    return Number.isFinite(number) ? number : fallback;
}

export function normalizeSliderStep(value, fallback = 1) {
    let number = normalizeSliderNumber(value, fallback);
    return number > 0 ? number : fallback;
}

export function normalizeSliderRange(input = {}) {
    let source = input != null && typeof input === "object" ? input : {};
    let min = normalizeSliderNumber(source.min, 0);
    let max = normalizeSliderNumber(source.max, 100);
    if (max < min) {
        max = min;
    }

    return {
        min: min,
        max: max,
        step: normalizeSliderStep(source.step, 1)
    };
}

export function normalizeSliderValue(value, range = {}) {
    let normalizedRange = normalizeSliderRange(range);
    let number = normalizeSliderNumber(value, normalizedRange.min);
    if (number < normalizedRange.min) {
        return normalizedRange.min;
    }
    if (number > normalizedRange.max) {
        return normalizedRange.max;
    }
    return number;
}

export function normalizeSliderLabel(value) {
    return typeof value === "string" ? value : "";
}

export function createSliderStateConfig(model = null) {
    if (model == null) {
        return null;
    }

    let state = {};
    let min = typeof model.getMin === "function" ? model.getMin() : 0;
    let max = typeof model.getMax === "function" ? model.getMax() : 100;
    let step = typeof model.getStep === "function" ? model.getStep() : 1;
    let value = typeof model.getValue === "function" ? model.getValue() : 0;
    let label = typeof model.getLabel === "function" ? model.getLabel() : "";
    let disabled = typeof model.isDisabled === "function" ? model.isDisabled() : false;

    if (min !== 0) {
        state.min = min;
    }
    if (max !== 100) {
        state.max = max;
    }
    if (step !== 1) {
        state.step = step;
    }
    if (value !== 0 || min !== 0 || max !== 100) {
        state.value = value;
    }
    if (label !== "") {
        state.label = label;
    }
    if (disabled === true) {
        state.disabled = true;
    }

    return Object.keys(state).length > 0 ? state : null;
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
        if (hasOwn(state, "min") || hasOwn(state, "max") || hasOwn(state, "step")) {
            changed = this.setRange({
                min: hasOwn(state, "min") ? state.min : this.min,
                max: hasOwn(state, "max") ? state.max : this.max,
                step: hasOwn(state, "step") ? state.step : this.step
            }, options) || changed;
        }
        if (hasOwn(state, "value")) {
            changed = this.setValue(state.value, options) || changed;
        }
        if (hasOwn(state, "label")) {
            changed = this.setLabel(state.label, options) || changed;
        }
        if (hasOwn(state, "disabled")) {
            changed = this.setDisabled(state.disabled, options) || changed;
        }
        return changed;
    }
}
