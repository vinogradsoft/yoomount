import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    hasStateProperty,
    pickComponentStatePatch
} from "../ComponentValueSupport";
import {
    COLOR_PICKER_SET_STATE,
    COLOR_PICKER_SET_VALUE,
    resolveColorPickerIntentDescriptor
} from "../ColorPickerIntentNames";

const COLOR_PICKER_STATE_FIELDS = ["value", "alpha", "label", "disabled"];

function resolveColorPickerStatePatch(payload = null) {
    return pickComponentStatePatch(payload, COLOR_PICKER_STATE_FIELDS);
}

export default class ColorPickerTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [COLOR_PICKER_SET_STATE]: resolveColorPickerIntentDescriptor(COLOR_PICKER_SET_STATE),
                [COLOR_PICKER_SET_VALUE]: resolveColorPickerIntentDescriptor(COLOR_PICKER_SET_VALUE)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [COLOR_PICKER_SET_STATE]: this.acceptSetState.bind(this),
                [COLOR_PICKER_SET_VALUE]: this.acceptSetValue.bind(this)
            }
        };
    }

    acceptSetValue(event) {
        let payload = this.resolveIntentMeta(event);
        if (!hasStateProperty(payload, "value")) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.setValue === "function"
            ? component.setValue(payload.value)
            : false;
    }

    acceptSetState(event) {
        let patch = resolveColorPickerStatePatch(this.resolveIntentMeta(event));
        if (patch == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.applyStateConfig === "function"
            ? component.applyStateConfig(patch)
            : false;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
