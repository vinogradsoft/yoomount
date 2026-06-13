import Container from "./Container";
import {
    pickComponentStatePatch,
    resolveComponentStateConfig
} from "./ComponentValueSupport";
import PropertyEvent from "./event/PropertyEvent";
import SliderUI from "./ui/SliderUI";
import SliderModel, {
    createSliderStateConfig,
    normalizeSliderValue
} from "./SliderModel";
import {
    createSliderIntentJobMessage,
    SLIDER_SET_STATE,
    SLIDER_SET_VALUE
} from "./SliderIntentNames";

const SLIDER_STATE_FIELDS = ["min", "max", "step", "value", "label", "disabled"];

function resolveSliderStatePatch(state = null) {
    return pickComponentStatePatch(state, SLIDER_STATE_FIELDS);
}

export default class Slider extends Container {

    constructor(data = {}) {
        super();
        this.name = "Slider";
        this.model = null;
        this.setUI(SliderUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new SliderModel());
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

    getStep() {
        return this.getModel().getStep();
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

        let normalized = normalizeSliderValue(value, {
            min: this.getMin(),
            max: this.getMax(),
            step: this.getStep()
        });
        return this.requestRuntimeIntent(SLIDER_SET_VALUE, {
            value: normalized
        }, createSliderIntentJobMessage, () => this.setValue(normalized));
    }

    requestSetRange(range = {}) {
        return this.requestSetState(pickComponentStatePatch(range, ["min", "max", "step"]));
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

    setDisabled(disabled) {
        return this.getModel().setDisabled(disabled);
    }

    isDisabled() {
        return this.getModel().isDisabled();
    }

    requestSetDisabled(disabled) {
        return this.requestSetState({
            disabled: disabled === true
        });
    }

    requestSetState(state = {}) {
        let patch = resolveSliderStatePatch(state);
        if (patch == null) {
            return false;
        }

        return this.requestRuntimeIntent(SLIDER_SET_STATE, patch, createSliderIntentJobMessage, () => {
            return this.applyStateConfig(patch);
        });
    }

    getValueDescriptor() {
        return {
            min: this.getMin(),
            max: this.getMax(),
            step: this.getStep(),
            value: this.getValue(),
            label: this.getLabel(),
            disabled: this.isDisabled()
        };
    }

    applyStateConfig(state = null) {
        let model = this.getModel();
        return model != null && typeof model.applyStateConfig === "function"
            ? model.applyStateConfig(state)
            : false;
    }

    getStateEnvironment() {
        return createSliderStateConfig(this.getModel());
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
