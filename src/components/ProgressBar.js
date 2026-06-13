import Container from "./Container";
import {resolveComponentStateConfig} from "./ComponentValueSupport";
import PropertyEvent from "./event/PropertyEvent";
import ProgressBarUI from "./ui/ProgressBarUI";
import ProgressBarModel, {
    createProgressBarStateConfig,
    normalizeProgressBarValue
} from "./ProgressBarModel";
import {
    createProgressBarIntentJobMessage,
    PROGRESS_BAR_SET_INDETERMINATE,
    PROGRESS_BAR_SET_STATE,
    PROGRESS_BAR_SET_VALUE
} from "./ProgressBarIntentNames";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function resolveProgressBarStatePatch(state = null) {
    if (state == null || typeof state !== "object" || Array.isArray(state)) {
        return null;
    }

    let patch = {};
    ["min", "max", "value", "label", "indeterminate"].forEach((key) => {
        if (hasOwn(state, key)) {
            patch[key] = state[key];
        }
    });

    return Object.keys(patch).length > 0 ? patch : null;
}

export default class ProgressBar extends Container {

    constructor(data = {}) {
        super();
        this.name = "ProgressBar";
        this.model = null;
        this.setUI(ProgressBarUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new ProgressBarModel());
        this.applyStateConfig(resolveComponentStateConfig(data));
    }

    getModel() {
        return this.model;
    }

    setModel(model) {
        if (model == null || typeof model.addStateChangedListener !== "function") {
            return false;
        }

        let oldValue = this.model;
        if (oldValue === model) {
            return false;
        }

        this.model = model;
        let event = new PropertyEvent(this, "MODEL_CHANGED", oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getMin() {
        return this.getModel().getMin();
    }

    getMax() {
        return this.getModel().getMax();
    }

    setRange(range = {}) {
        return this.getModel().setRange(range);
    }

    getValue() {
        return this.getModel().getValue();
    }

    setValue(value) {
        return this.getModel().setValue(value);
    }

    canSetValue(value) {
        return Number.isFinite(Number(value));
    }

    requestSetValue(value) {
        if (!this.canSetValue(value)) {
            return false;
        }

        let normalized = normalizeProgressBarValue(value, {
            min: this.getMin(),
            max: this.getMax()
        });
        return this.requestRuntimeIntent(PROGRESS_BAR_SET_VALUE, {
            value: normalized
        }, createProgressBarIntentJobMessage, () => this.setValue(normalized));
    }

    requestSetRange(range = {}) {
        let patch = {};
        if (hasOwn(range, "min")) {
            patch.min = range.min;
        }
        if (hasOwn(range, "max")) {
            patch.max = range.max;
        }
        return this.requestSetState(patch);
    }

    setLabel(label) {
        return this.getModel().setLabel(label);
    }

    getLabel() {
        return this.getModel().getLabel();
    }

    requestSetLabel(label) {
        return this.requestSetState({
            label: label
        });
    }

    setIndeterminate(indeterminate) {
        return this.getModel().setIndeterminate(indeterminate);
    }

    isIndeterminate() {
        return this.getModel().isIndeterminate();
    }

    requestSetIndeterminate(indeterminate) {
        return this.requestRuntimeIntent(PROGRESS_BAR_SET_INDETERMINATE, {
            indeterminate: indeterminate === true
        }, createProgressBarIntentJobMessage, () => this.setIndeterminate(indeterminate));
    }

    requestSetState(state = {}) {
        let patch = resolveProgressBarStatePatch(state);
        if (patch == null) {
            return false;
        }

        return this.requestRuntimeIntent(PROGRESS_BAR_SET_STATE, patch, createProgressBarIntentJobMessage, () => {
            return this.applyStateConfig(patch);
        });
    }

    getProgressRatio() {
        let min = this.getMin();
        let max = this.getMax();
        if (max <= min) {
            return 0;
        }
        let ratio = (this.getValue() - min) / (max - min);
        if (ratio < 0) {
            return 0;
        }
        if (ratio > 1) {
            return 1;
        }
        return ratio;
    }

    getValueDescriptor() {
        return {
            min: this.getMin(),
            max: this.getMax(),
            value: this.getValue(),
            ratio: this.getProgressRatio(),
            label: this.getLabel(),
            indeterminate: this.isIndeterminate()
        };
    }

    applyStateConfig(state = null) {
        let model = this.getModel();
        return model != null && typeof model.applyStateConfig === "function"
            ? model.applyStateConfig(state)
            : false;
    }

    getStateEnvironment() {
        return createProgressBarStateConfig(this.getModel());
    }

    transform(initiator) {
        if (this.ui != null && typeof this.ui.transform === "function") {
            this.ui.transform(this);
        }
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveComponentStateConfig(object));
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }
}

class ModelHandler {

    constructor(component) {
        this.component = component;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "MODEL_CHANGED") {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }

        this.component.transform(this.component);
    }

    stateChanged(e) {
        this.component.transform(this.component);
    }
}
