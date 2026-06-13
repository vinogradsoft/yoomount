import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    hasStateProperty,
    pickComponentStatePatch
} from "../ComponentValueSupport";
import {
    resolveSliderIntentDescriptor,
    SLIDER_SET_STATE,
    SLIDER_SET_VALUE
} from "../SliderIntentNames";

const SLIDER_STATE_FIELDS = ["min", "max", "step", "value", "label", "disabled"];

function resolveSliderStatePatch(payload = null) {
    return pickComponentStatePatch(payload, SLIDER_STATE_FIELDS);
}

export default class SliderTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [SLIDER_SET_STATE]: resolveSliderIntentDescriptor(SLIDER_SET_STATE),
                [SLIDER_SET_VALUE]: resolveSliderIntentDescriptor(SLIDER_SET_VALUE)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [SLIDER_SET_STATE]: this.acceptSetState.bind(this),
                [SLIDER_SET_VALUE]: this.acceptSetValue.bind(this)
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
        let patch = resolveSliderStatePatch(this.resolveIntentMeta(event));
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
