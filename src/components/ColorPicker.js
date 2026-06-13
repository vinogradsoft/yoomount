import Container from "./Container";
import {
    pickComponentStatePatch,
    resolveComponentStateConfig
} from "./ComponentValueSupport";
import ColorPickerModel, {
    createColorPickerStateConfig,
    isColorPickerAlpha,
    isColorPickerValue,
    normalizeColorPickerAlpha,
    normalizeColorPickerValue
} from "./ColorPickerModel";
import {
    COLOR_PICKER_SET_STATE,
    COLOR_PICKER_SET_VALUE,
    createColorPickerIntentJobMessage
} from "./ColorPickerIntentNames";
import PropertyEvent from "./event/PropertyEvent";
import ColorPickerUI from "./ui/ColorPickerUI";

const COLOR_PICKER_STATE_FIELDS = ["value", "alpha", "label", "disabled"];

function resolveColorPickerStatePatch(state = null) {
    return pickComponentStatePatch(state, COLOR_PICKER_STATE_FIELDS);
}

export default class ColorPicker extends Container {

    constructor(data = {}) {
        super();
        this.name = "ColorPicker";
        this.model = null;
        this.setUI(ColorPickerUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new ColorPickerModel());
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

    getValue() {
        return this.getModel().getValue();
    }

    setValue(value) {
        return this.getModel().setValue(value);
    }

    canSetValue(value) {
        return isColorPickerValue(value);
    }

    requestSetValue(value) {
        if (!this.canSetValue(value)) {
            return false;
        }

        let normalized = normalizeColorPickerValue(value, this.getValue());
        return this.requestRuntimeIntent(COLOR_PICKER_SET_VALUE, {
            value: normalized
        }, createColorPickerIntentJobMessage, () => this.setValue(normalized));
    }

    setLabel(label) {
        return this.getModel().setLabel(label);
    }

    getLabel() {
        return this.getModel().getLabel();
    }

    getAlpha() {
        return this.getModel().getAlpha();
    }

    setAlpha(alpha) {
        return this.getModel().setAlpha(alpha);
    }

    canSetAlpha(alpha) {
        return isColorPickerAlpha(alpha);
    }

    requestSetAlpha(alpha) {
        if (!this.canSetAlpha(alpha)) {
            return false;
        }

        return this.requestSetState({
            alpha: normalizeColorPickerAlpha(alpha, this.getAlpha())
        });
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
        let patch = resolveColorPickerStatePatch(state);
        if (patch == null) {
            return false;
        }

        return this.requestRuntimeIntent(COLOR_PICKER_SET_STATE, patch, createColorPickerIntentJobMessage, () => {
            return this.applyStateConfig(patch);
        });
    }

    getValueDescriptor() {
        return {
            value: this.getValue(),
            alpha: this.getAlpha(),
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
        return createColorPickerStateConfig(this.getModel());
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
