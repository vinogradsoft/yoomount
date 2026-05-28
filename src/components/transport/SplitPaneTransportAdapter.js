import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveSplitPaneIntentDescriptor,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_ORIENTATION
} from "../SplitPaneIntentNames";
import {
    normalizeSplitPaneOrientation
} from "../SplitPaneModel";

function normalizePaneSizeEntries(component, paneSizes) {
    if (!Array.isArray(paneSizes) || paneSizes.length < 1) {
        return null;
    }

    let seen = new Set();
    let result = [];
    for (let i = 0; i < paneSizes.length; i++) {
        let entry = paneSizes[i];
        if (entry == null || typeof entry !== "object" || Array.isArray(entry)) {
            return null;
        }
        let paneId = typeof entry.paneId === "string" ? entry.paneId : null;
        if (paneId == null || seen.has(paneId) || component == null || typeof component.normalizePaneSizePx !== "function") {
            return null;
        }
        let sizePx = component.normalizePaneSizePx(paneId, entry.sizePx);
        if (typeof sizePx === "undefined" || sizePx == null) {
            return null;
        }
        seen.add(paneId);
        result.push({
            paneId: paneId,
            sizePx: sizePx
        });
    }
    return result;
}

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
        let normalizedEntries = normalizePaneSizeEntries(
            component,
            payload != null ? payload.paneSizes : null
        );
        if (normalizedEntries == null
            || component == null
            || typeof component.applyPaneSizes !== "function") {
            return false;
        }

        return component.applyPaneSizes(normalizedEntries);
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
