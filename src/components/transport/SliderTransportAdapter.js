import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveSliderIntentDescriptor,
    SLIDER_SET_VALUE
} from "../SliderIntentNames";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

export default class SliderTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [SLIDER_SET_VALUE]: resolveSliderIntentDescriptor(SLIDER_SET_VALUE)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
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

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
