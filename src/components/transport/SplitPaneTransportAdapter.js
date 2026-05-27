import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveSplitPaneIntentDescriptor,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "../SplitPaneIntentNames";
import {
    normalizeSplitPaneOrientation
} from "../SplitPaneModel";

export default class SplitPaneTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "SPLIT_PANE_RUNTIME"
        });
    }

    getSupportedRuntimeProfiles() {
        return ["layout-split"];
    }

    getDefaultRuntimeProfile() {
        return "layout-split";
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [SPLIT_PANE_RESIZE]: resolveSplitPaneIntentDescriptor(SPLIT_PANE_RESIZE),
                [SPLIT_PANE_SET_ORIENTATION]: resolveSplitPaneIntentDescriptor(SPLIT_PANE_SET_ORIENTATION)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [SPLIT_PANE_RESIZE]: this.acceptResize.bind(this),
                [SPLIT_PANE_SET_ORIENTATION]: this.acceptSetOrientation.bind(this)
            }
        };
    }

    acceptResize(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let hasPrimarySizePx = payload != null && Object.prototype.hasOwnProperty.call(payload, "primarySizePx");
        let normalizedSizePx = hasPrimarySizePx && component != null && typeof component.normalizePrimarySizePx === "function"
            ? component.normalizePrimarySizePx(payload.primarySizePx)
            : undefined;
        if (typeof normalizedSizePx === "undefined"
            || component == null
            || typeof component.setPrimarySizePx !== "function") {
            return false;
        }

        return typeof component.getPrimarySizePx === "function"
            && component.getPrimarySizePx() === normalizedSizePx
            ? true
            : component.setPrimarySizePx(normalizedSizePx);
    }

    acceptSetOrientation(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let normalizedOrientation = payload != null
            ? normalizeSplitPaneOrientation(payload.orientation)
            : undefined;
        if (typeof normalizedOrientation === "undefined"
            || component == null
            || typeof component.setOrientation !== "function") {
            return false;
        }

        return typeof component.getOrientation === "function"
            && component.getOrientation() === normalizedOrientation
            ? true
            : component.setOrientation(normalizedOrientation);
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }

}
