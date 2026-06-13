import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveSliderIntentDescriptor,
    SLIDER_SET_STATE,
    SLIDER_SET_VALUE
} from "../SliderIntentNames";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function resolveSliderStatePatch(payload = null) {
    if (payload == null || typeof payload !== "object" || Array.isArray(payload)) {
        return null;
    }

    let patch = {};
    ["min", "max", "step", "value", "label", "disabled"].forEach((key) => {
        if (hasOwn(payload, key)) {
            patch[key] = payload[key];
        }
    });

    return Object.keys(patch).length > 0 ? patch : null;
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
        if (!hasOwn(payload, "value")) {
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
