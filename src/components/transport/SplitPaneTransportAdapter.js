import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveSplitPaneIntentDescriptor,
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_PANE_VISIBILITY,
    SPLIT_PANE_SET_ORIENTATION
} from "../SplitPaneIntentNames";
import {
    normalizeSplitPaneOrientation,
    normalizeSplitPanePaneDescriptor,
    normalizeSplitPanePaneId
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

function samePaneDescriptor(a, b) {
    return a != null
        && b != null
        && a.id === b.id
        && (Number.isFinite(a.sizePx) ? a.sizePx : null) === (Number.isFinite(b.sizePx) ? b.sizePx : null)
        && (Number.isFinite(a.minSizePx) ? a.minSizePx : null) === (Number.isFinite(b.minSizePx) ? b.minSizePx : null)
        && (Number.isFinite(a.maxSizePx) ? a.maxSizePx : null) === (Number.isFinite(b.maxSizePx) ? b.maxSizePx : null);
}

function normalizePaneInsertIndex(index, paneCount) {
    if (index == null) {
        return Math.max(0, paneCount);
    }
    if (!Number.isInteger(index)) {
        return undefined;
    }
    return Math.max(0, Math.min(index, Math.max(0, paneCount)));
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
                [SPLIT_PANE_SET_ORIENTATION]: resolveSplitPaneIntentDescriptor(SPLIT_PANE_SET_ORIENTATION),
                [SPLIT_PANE_INSERT_PANE]: resolveSplitPaneIntentDescriptor(SPLIT_PANE_INSERT_PANE),
                [SPLIT_PANE_REMOVE_PANE]: resolveSplitPaneIntentDescriptor(SPLIT_PANE_REMOVE_PANE),
                [SPLIT_PANE_SET_PANE_VISIBILITY]: resolveSplitPaneIntentDescriptor(SPLIT_PANE_SET_PANE_VISIBILITY)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [SPLIT_PANE_RESIZE]: this.acceptResize.bind(this),
                [SPLIT_PANE_SET_ORIENTATION]: this.acceptSetOrientation.bind(this),
                [SPLIT_PANE_INSERT_PANE]: this.acceptInsertPane.bind(this),
                [SPLIT_PANE_REMOVE_PANE]: this.acceptRemovePane.bind(this),
                [SPLIT_PANE_SET_PANE_VISIBILITY]: this.acceptSetPaneVisibility.bind(this)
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

    acceptInsertPane(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let descriptor = normalizeSplitPanePaneDescriptor(payload != null ? payload.pane : null);
        if (descriptor == null || component == null || typeof component.getPaneIds !== "function") {
            return false;
        }

        let rawIndex = payload != null ? payload.index : null;
        let normalizedIndex = normalizePaneInsertIndex(rawIndex, component.getPaneIds().length);
        if (typeof normalizedIndex === "undefined") {
            return false;
        }

        if (typeof component.hasPane === "function" && component.hasPane(descriptor.id)) {
            let current = typeof component.getPaneDescriptor === "function"
                ? component.getPaneDescriptor(descriptor.id)
                : null;
            let currentIndex = component.getPaneIds().indexOf(descriptor.id);
            return samePaneDescriptor(current, descriptor)
                && (rawIndex == null || currentIndex === normalizedIndex);
        }

        return typeof component.insertPane === "function"
            ? component.insertPane(descriptor.id, normalizedIndex, descriptor)
            : false;
    }

    acceptRemovePane(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let paneId = normalizeSplitPanePaneId(payload != null ? payload.paneId : null);
        if (typeof paneId === "undefined"
            || component == null
            || typeof component.removePane !== "function") {
            return false;
        }

        return component.removePane(paneId);
    }

    acceptSetPaneVisibility(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let paneId = normalizeSplitPanePaneId(payload != null ? payload.paneId : null);
        let visible = payload != null ? payload.visible : null;
        if (typeof paneId === "undefined"
            || typeof visible !== "boolean"
            || component == null
            || typeof component.setPaneVisibility !== "function"
            || typeof component.isPaneVisible !== "function"
            || typeof component.getPaneSizePx !== "function") {
            return false;
        }

        let hasExplicitSize = Object.prototype.hasOwnProperty.call(payload, "sizePx")
            && payload.sizePx != null;
        let hasFallbackSize = Object.prototype.hasOwnProperty.call(payload, "fallbackSizePx")
            && payload.fallbackSizePx != null;
        if (visible === true && (hasExplicitSize || hasFallbackSize)) {
            if (typeof component.resolvePaneVisibleSizePx !== "function") {
                return false;
            }
            let normalizedSizePx = component.resolvePaneVisibleSizePx(
                paneId,
                hasExplicitSize ? payload.sizePx : payload.fallbackSizePx,
                {
                    preferRememberedSize: !hasExplicitSize && hasFallbackSize
                }
            );
            if (typeof normalizedSizePx === "undefined") {
                return false;
            }
            if (component.getPaneSizePx(paneId) === normalizedSizePx) {
                return true;
            }
        }
        if (visible === true && component.isPaneVisible(paneId) && !hasExplicitSize) {
            return true;
        }
        if (visible !== true && !component.isPaneVisible(paneId)) {
            return true;
        }

        return component.setPaneVisibility(
            paneId,
            visible,
            hasExplicitSize
                ? {sizePx: payload.sizePx}
                : hasFallbackSize
                    ? {fallbackSizePx: payload.fallbackSizePx}
                    : {}
        );
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }

}
