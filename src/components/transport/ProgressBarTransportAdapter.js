import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    PROGRESS_BAR_SET_INDETERMINATE,
    PROGRESS_BAR_SET_STATE,
    PROGRESS_BAR_SET_VALUE,
    resolveProgressBarIntentDescriptor
} from "../ProgressBarIntentNames";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function resolveProgressBarStatePatch(payload = null) {
    if (payload == null || typeof payload !== "object" || Array.isArray(payload)) {
        return null;
    }

    let patch = {};
    ["min", "max", "value", "label", "indeterminate"].forEach((key) => {
        if (hasOwn(payload, key)) {
            patch[key] = payload[key];
        }
    });

    return Object.keys(patch).length > 0 ? patch : null;
}

export default class ProgressBarTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [PROGRESS_BAR_SET_INDETERMINATE]: resolveProgressBarIntentDescriptor(PROGRESS_BAR_SET_INDETERMINATE),
                [PROGRESS_BAR_SET_STATE]: resolveProgressBarIntentDescriptor(PROGRESS_BAR_SET_STATE),
                [PROGRESS_BAR_SET_VALUE]: resolveProgressBarIntentDescriptor(PROGRESS_BAR_SET_VALUE)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [PROGRESS_BAR_SET_INDETERMINATE]: this.acceptSetIndeterminate.bind(this),
                [PROGRESS_BAR_SET_STATE]: this.acceptSetState.bind(this),
                [PROGRESS_BAR_SET_VALUE]: this.acceptSetValue.bind(this)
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

    acceptSetIndeterminate(event) {
        let payload = this.resolveIntentMeta(event);
        if (!hasOwn(payload, "indeterminate")) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.setIndeterminate === "function"
            ? component.setIndeterminate(payload.indeterminate === true)
            : false;
    }

    acceptSetState(event) {
        let patch = resolveProgressBarStatePatch(this.resolveIntentMeta(event));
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
