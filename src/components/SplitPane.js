import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import SplitPaneTabGroupController from "./SplitPaneTabGroupController";
import SplitPaneUI from "./ui/SplitPaneUI";
import {
    createDefaultSplitPaneDescriptors,
    normalizeSplitPaneBoundarySizePx,
    normalizeSplitPaneOrientation,
    normalizeSplitPanePaneDescriptor,
    normalizeSplitPanePaneId,
    normalizeSplitPanePaneSizePx,
    resolveSplitPanePaneIdFromRole,
    SPLIT_PANE_DEFAULT_END_PANE_ID,
    SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX,
    SPLIT_PANE_DEFAULT_ORIENTATION,
    SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX,
    SPLIT_PANE_DEFAULT_START_PANE_ID,
    toSplitPanePaneRole
} from "./SplitPaneModel";
import {
    createSplitPaneIntentJobMessage,
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_PANE_VISIBILITY,
    SPLIT_PANE_SET_ORIENTATION
} from "./SplitPaneIntentNames";

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveStateConfig(input = null) {
    return input != null && typeof input === "object" && input.state != null && typeof input.state === "object"
        ? input.state
        : null;
}

function clonePaneDescriptor(descriptor) {
    return {
        id: descriptor.id,
        sizePx: Number.isFinite(descriptor.sizePx) ? descriptor.sizePx : null,
        minSizePx: Number.isFinite(descriptor.minSizePx) ? descriptor.minSizePx : null,
        maxSizePx: Number.isFinite(descriptor.maxSizePx) ? descriptor.maxSizePx : null
    };
}

function createPaneDescriptorMeta(descriptor) {
    let meta = {
        id: descriptor.id
    };
    if (Number.isFinite(descriptor.sizePx)) {
        meta.sizePx = descriptor.sizePx;
    }
    if (Number.isFinite(descriptor.minSizePx)) {
        meta.minSizePx = descriptor.minSizePx;
    }
    if (Number.isFinite(descriptor.maxSizePx)) {
        meta.maxSizePx = descriptor.maxSizePx;
    }
    return meta;
}

function normalizePaneDescriptors(panes) {
    if (!Array.isArray(panes) || panes.length < 1) {
        return null;
    }

    let seen = new Set();
    let result = [];
    for (let i = 0; i < panes.length; i++) {
        let descriptor = normalizeSplitPanePaneDescriptor(panes[i]);
        if (descriptor == null || seen.has(descriptor.id)) {
            return null;
        }
        seen.add(descriptor.id);
        result.push(descriptor);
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

function samePaneDescriptors(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i++) {
        if (!samePaneDescriptor(a[i], b[i])) {
            return false;
        }
    }
    return true;
}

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
        let paneId = normalizeSplitPanePaneId(entry.paneId);
        if (typeof paneId === "undefined" || seen.has(paneId) || !component.hasPane(paneId)) {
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

function normalizePaneInsertIndex(index, paneCount) {
    if (index == null) {
        return Math.max(0, paneCount);
    }
    if (!Number.isInteger(index)) {
        return undefined;
    }
    return Math.max(0, Math.min(index, Math.max(0, paneCount)));
}

function isDefaultPanePair(panes) {
    return Array.isArray(panes)
        && panes.length === 2
        && panes[0].id === SPLIT_PANE_DEFAULT_START_PANE_ID
        && panes[1].id === SPLIT_PANE_DEFAULT_END_PANE_ID;
}

function isDefaultPaneDescriptor(descriptor) {
    return descriptor != null
        && !Number.isFinite(descriptor.sizePx)
        && !Number.isFinite(descriptor.minSizePx)
        && !Number.isFinite(descriptor.maxSizePx);
}

function notifyComponentLayoutChanged(component) {
    if (component == null) {
        return false;
    }
    if (typeof component.notifyLayoutChanged === "function") {
        return component.notifyLayoutChanged() === true;
    }
    if (typeof component.onLayoutChanged === "function") {
        return component.onLayoutChanged() === true;
    }
    return false;
}

export default class SplitPane extends Container {

    constructor(data = {}) {
        super();
        this.name = "SplitPane";
        this.orientation = SPLIT_PANE_DEFAULT_ORIENTATION;
        this.collapseSinglePane = true;
        this.paneDescriptors = createDefaultSplitPaneDescriptors();
        this.collapsedPaneSizes = new Map();
        this.tabGroupController = new SplitPaneTabGroupController(this);
        this.setUI(SplitPaneUI.createUi(this));
        this.applyStateConfig(data);
    }

    createTabbedPaneGroupAdjacentTo(tabbedPane, options = {}) {
        return this.tabGroupController.createGroupAdjacentTo(tabbedPane, options);
    }

    canMoveTabbedPaneContextToNewGroup(tabbedPane, contextReference, options = {}) {
        return this.tabGroupController.canMoveContextToNewGroup(tabbedPane, contextReference, options);
    }

    moveTabbedPaneContextToNewGroup(tabbedPane, contextReference, options = {}) {
        return this.tabGroupController.moveContextToNewGroup(tabbedPane, contextReference, options);
    }

    canSplitTabbedPaneContextView(tabbedPane, contextReference, options = {}) {
        return this.tabGroupController.canSplitContextView(tabbedPane, contextReference, options);
    }

    splitTabbedPaneContextView(tabbedPane, contextReference, options = {}) {
        return this.tabGroupController.splitContextView(tabbedPane, contextReference, options);
    }

    canMoveTabbedPaneContextToAdjacentGroup(tabbedPane, contextReference, options = {}) {
        return this.tabGroupController.canMoveContextToAdjacentGroup(tabbedPane, contextReference, options);
    }

    moveTabbedPaneContextToAdjacentGroup(tabbedPane, contextReference, options = {}) {
        return this.tabGroupController.moveContextToAdjacentGroup(tabbedPane, contextReference, options);
    }

    getName() {
        return this.name;
    }

    getOrientation() {
        return this.orientation;
    }

    setOrientation(orientation) {
        let normalizedOrientation = normalizeSplitPaneOrientation(orientation);
        if (typeof normalizedOrientation === "undefined") {
            return false;
        }
        let oldValue = this.orientation;
        if (oldValue === normalizedOrientation) {
            return false;
        }

        this.orientation = normalizedOrientation;
        let event = new PropertyEvent(this, "SPLIT_PANE_ORIENTATION_CHANGED", oldValue, normalizedOrientation);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    shouldCollapseSinglePane() {
        return this.collapseSinglePane !== false;
    }

    setCollapseSinglePane(collapseSinglePane) {
        if (typeof collapseSinglePane !== "boolean") {
            return false;
        }
        let oldValue = this.collapseSinglePane;
        if (oldValue === collapseSinglePane) {
            return false;
        }
        this.collapseSinglePane = collapseSinglePane;
        let event = new PropertyEvent(this, "SPLIT_PANE_COLLAPSE_SINGLE_PANE_CHANGED", oldValue, collapseSinglePane);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    requestSetOrientation(orientation) {
        let normalizedOrientation = normalizeSplitPaneOrientation(orientation);
        if (typeof normalizedOrientation === "undefined") {
            return false;
        }

        return this.requestIntent(SPLIT_PANE_SET_ORIENTATION, {
            orientation: normalizedOrientation
        }, () => this.getOrientation() === normalizedOrientation || this.setOrientation(normalizedOrientation));
    }

    getPaneDescriptors() {
        return this.paneDescriptors.map((descriptor) => clonePaneDescriptor(descriptor));
    }

    getPaneIds() {
        return this.paneDescriptors.map((descriptor) => descriptor.id);
    }

    getPaneDescriptor(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined") {
            return null;
        }
        let descriptor = this.paneDescriptors.find((item) => item.id === normalizedPaneId);
        return descriptor == null ? null : clonePaneDescriptor(descriptor);
    }

    hasPane(paneId) {
        return this.getPaneDescriptor(paneId) != null;
    }

    isPaneCollapsed(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        return typeof normalizedPaneId !== "undefined"
            && this.hasPane(normalizedPaneId)
            && this.getPaneSizePx(normalizedPaneId) === 0;
    }

    isPaneVisible(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        return typeof normalizedPaneId !== "undefined"
            && this.hasPane(normalizedPaneId)
            && !this.isPaneCollapsed(normalizedPaneId);
    }

    canCollapsePane(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        return typeof normalizedPaneId !== "undefined"
            && this.hasPane(normalizedPaneId)
            && this.getPaneMinSizePx(normalizedPaneId) === 0;
    }

    setPaneDescriptors(panes) {
        let normalizedPanes = normalizePaneDescriptors(panes);
        if (normalizedPanes == null) {
            return false;
        }

        let oldValue = this.getPaneDescriptors();
        if (samePaneDescriptors(oldValue, normalizedPanes)) {
            return false;
        }

        this.paneDescriptors = normalizedPanes;
        let nextPaneIds = new Set(normalizedPanes.map((descriptor) => descriptor.id));
        for (let paneId of this.collapsedPaneSizes.keys()) {
            if (!nextPaneIds.has(paneId)) {
                this.collapsedPaneSizes.delete(paneId);
            }
        }
        let event = new PropertyEvent(this, "SPLIT_PANE_PANES_CHANGED", oldValue, this.getPaneDescriptors());
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    insertPane(paneId, index = null, options = {}) {
        let descriptor = normalizeSplitPanePaneDescriptor({
            ...(options != null && typeof options === "object" ? options : {}),
            id: paneId
        });
        if (descriptor == null || this.hasPane(descriptor.id)) {
            return false;
        }

        let panes = this.getPaneDescriptors();
        let normalizedIndex = normalizePaneInsertIndex(index, panes.length);
        if (typeof normalizedIndex === "undefined") {
            return false;
        }
        panes.splice(normalizedIndex, 0, descriptor);
        return this.setPaneDescriptors(panes);
    }

    addPane(paneId, options = {}) {
        return this.insertPane(paneId, null, options);
    }

    removePane(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (!this.canRemovePane(normalizedPaneId)) {
            return false;
        }

        let panes = this.getPaneDescriptors().filter((descriptor) => descriptor.id !== normalizedPaneId);
        let changed = panes.length !== this.paneDescriptors.length && this.setPaneDescriptors(panes);
        if (changed) {
            this.collapsedPaneSizes.delete(normalizedPaneId);
        }
        return changed;
    }

    canRemovePane(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || this.paneDescriptors.length <= 1) {
            return false;
        }

        return this.hasPane(normalizedPaneId) && this.getPaneComponents(normalizedPaneId).length < 1;
    }

    getPaneSizePx(paneId) {
        let descriptor = this.getPaneDescriptor(paneId);
        return descriptor != null && Number.isFinite(descriptor.sizePx)
            ? descriptor.sizePx
            : null;
    }

    getPaneMinSizePx(paneId) {
        let descriptor = this.getPaneDescriptor(paneId);
        if (descriptor == null) {
            return SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX;
        }
        return Number.isFinite(descriptor.minSizePx)
            ? descriptor.minSizePx
            : SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX;
    }

    getPaneMaxSizePx(paneId) {
        let descriptor = this.getPaneDescriptor(paneId);
        if (descriptor == null || !Number.isFinite(descriptor.maxSizePx)) {
            return null;
        }
        return Math.max(this.getPaneMinSizePx(paneId), descriptor.maxSizePx);
    }

    updatePaneDescriptor(paneId, updater, propertyName, oldValue, fallback = null) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined") {
            return false;
        }

        let index = this.paneDescriptors.findIndex((descriptor) => descriptor.id === normalizedPaneId);
        if (index === -1) {
            return false;
        }

        let descriptor = clonePaneDescriptor(this.paneDescriptors[index]);
        updater(descriptor);
        if (samePaneDescriptor(this.paneDescriptors[index], descriptor)) {
            return false;
        }

        this.paneDescriptors[index] = descriptor;
        let newValue = fallback == null ? {
            paneId: normalizedPaneId,
            descriptor: clonePaneDescriptor(descriptor)
        } : fallback();
        let event = new PropertyEvent(this, propertyName, oldValue, newValue);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    normalizePaneSizePx(paneId, sizePx) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || !this.hasPane(normalizedPaneId)) {
            return undefined;
        }
        return normalizeSplitPanePaneSizePx(sizePx, {
            minSizePx: this.getPaneMinSizePx(normalizedPaneId),
            maxSizePx: this.getPaneMaxSizePx(normalizedPaneId)
        });
    }

    setPaneSizePx(paneId, sizePx) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        let normalizedSizePx = this.normalizePaneSizePx(normalizedPaneId, sizePx);
        if (typeof normalizedSizePx === "undefined") {
            return false;
        }
        let oldValue = {
            paneId: normalizedPaneId,
            sizePx: this.getPaneSizePx(normalizedPaneId)
        };
        if (oldValue.sizePx === normalizedSizePx) {
            return false;
        }

        let changed = this.updatePaneDescriptor(
            normalizedPaneId,
            (descriptor) => {
                descriptor.sizePx = Number.isFinite(normalizedSizePx) ? normalizedSizePx : null;
            },
            "SPLIT_PANE_PANE_SIZE_CHANGED",
            oldValue,
            () => ({
                paneId: normalizedPaneId,
                sizePx: this.getPaneSizePx(normalizedPaneId)
            })
        );

        if (changed && normalizedPaneId === SPLIT_PANE_DEFAULT_START_PANE_ID) {
            let event = new PropertyEvent(this, "SPLIT_PANE_PRIMARY_SIZE_CHANGED", oldValue.sizePx, normalizedSizePx);
            this.contextSupport.getSupport(this).executeEvent(event);
        }
        return changed;
    }

    releaseAdjacentPaneSizeForEdgeCollapse(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined") {
            return false;
        }

        let index = this.paneDescriptors.findIndex((descriptor) => descriptor.id === normalizedPaneId);
        if (index === -1 || this.paneDescriptors.length < 2) {
            return false;
        }

        let adjacentPane = null;
        if (index === 0) {
            adjacentPane = this.paneDescriptors[1];
        } else if (index === this.paneDescriptors.length - 1) {
            adjacentPane = this.paneDescriptors[this.paneDescriptors.length - 2];
        }

        if (adjacentPane == null || !Number.isFinite(adjacentPane.sizePx)) {
            return false;
        }
        return this.setPaneSizePx(adjacentPane.id, null);
    }

    resolveRememberedPaneSizePx(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || !this.hasPane(normalizedPaneId)) {
            return undefined;
        }

        let rememberedSizePx = this.collapsedPaneSizes.get(normalizedPaneId);
        if (Number.isFinite(rememberedSizePx) && rememberedSizePx > 0) {
            let normalizedRememberedSizePx = this.normalizePaneSizePx(normalizedPaneId, rememberedSizePx);
            if (Number.isFinite(normalizedRememberedSizePx) && normalizedRememberedSizePx > 0) {
                return normalizedRememberedSizePx;
            }
        }
        return undefined;
    }

    resolvePaneVisibleSizePx(paneId, sizePx = null, options = {}) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || !this.hasPane(normalizedPaneId)) {
            return undefined;
        }

        let sourceOptions = options != null && typeof options === "object" && !Array.isArray(options)
            ? options
            : {};
        let normalizedSizePx = null;
        if (sizePx != null) {
            normalizedSizePx = this.normalizePaneSizePx(normalizedPaneId, sizePx);
            if (!Number.isFinite(normalizedSizePx) || normalizedSizePx <= 0) {
                return undefined;
            }
        }

        if (sourceOptions.preferRememberedSize === true) {
            let rememberedSizePx = this.resolveRememberedPaneSizePx(normalizedPaneId);
            if (typeof rememberedSizePx !== "undefined") {
                return rememberedSizePx;
            }
        }

        if (Number.isFinite(normalizedSizePx)) {
            return normalizedSizePx;
        }

        let rememberedSizePx = this.resolveRememberedPaneSizePx(normalizedPaneId);
        if (typeof rememberedSizePx !== "undefined") {
            return rememberedSizePx;
        }

        let fallbackSizePx = this.normalizePaneSizePx(normalizedPaneId, SPLIT_PANE_DEFAULT_PRIMARY_SIZE_PX);
        return Number.isFinite(fallbackSizePx) && fallbackSizePx > 0
            ? fallbackSizePx
            : undefined;
    }

    setPaneVisibility(paneId, visible, options = {}) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined"
            || !this.hasPane(normalizedPaneId)
            || typeof visible !== "boolean") {
            return false;
        }

        let sourceOptions = options != null && typeof options === "object" && !Array.isArray(options)
            ? options
            : {};
        let hasExplicitSize = Object.prototype.hasOwnProperty.call(sourceOptions, "sizePx")
            && sourceOptions.sizePx != null;
        let hasFallbackSize = Object.prototype.hasOwnProperty.call(sourceOptions, "fallbackSizePx")
            && sourceOptions.fallbackSizePx != null;
        let currentSizePx = this.getPaneSizePx(normalizedPaneId);

        if (visible !== true) {
            if (!this.canCollapsePane(normalizedPaneId)) {
                return false;
            }
            if (Number.isFinite(currentSizePx) && currentSizePx > 0) {
                this.collapsedPaneSizes.set(normalizedPaneId, currentSizePx);
            }
            if (currentSizePx === 0) {
                return false;
            }
            let collapsed = this.setPaneSizePx(normalizedPaneId, 0);
            let releasedAdjacentSize = collapsed
                && this.releaseAdjacentPaneSizeForEdgeCollapse(normalizedPaneId);
            return collapsed || releasedAdjacentSize;
        }

        if (!hasExplicitSize && currentSizePx !== 0) {
            return false;
        }

        let visibleSizePx = this.resolvePaneVisibleSizePx(
            normalizedPaneId,
            hasExplicitSize
                ? sourceOptions.sizePx
                : hasFallbackSize
                    ? sourceOptions.fallbackSizePx
                    : null,
            {
                preferRememberedSize: !hasExplicitSize && hasFallbackSize
            }
        );
        if (typeof visibleSizePx === "undefined") {
            return false;
        }
        if (currentSizePx === visibleSizePx) {
            return false;
        }
        return this.setPaneSizePx(normalizedPaneId, visibleSizePx);
    }

    togglePaneVisibility(paneId, options = {}) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || !this.hasPane(normalizedPaneId)) {
            return false;
        }
        return this.setPaneVisibility(normalizedPaneId, !this.isPaneVisible(normalizedPaneId), options);
    }

    setPaneMinSizePx(paneId, sizePx) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        let normalizedSizePx = normalizeSplitPaneBoundarySizePx(sizePx);
        if (typeof normalizedPaneId === "undefined" || typeof normalizedSizePx === "undefined") {
            return false;
        }
        if (normalizedSizePx === SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX) {
            normalizedSizePx = null;
        }

        let oldValue = {
            paneId: normalizedPaneId,
            minSizePx: this.getPaneMinSizePx(normalizedPaneId)
        };
        let changed = this.updatePaneDescriptor(
            normalizedPaneId,
            (descriptor) => {
                descriptor.minSizePx = Number.isFinite(normalizedSizePx) ? normalizedSizePx : null;
                if (Number.isFinite(descriptor.maxSizePx)) {
                    let minSizePx = Number.isFinite(descriptor.minSizePx)
                        ? descriptor.minSizePx
                        : SPLIT_PANE_DEFAULT_MIN_PANE_SIZE_PX;
                    descriptor.maxSizePx = Math.max(minSizePx, descriptor.maxSizePx);
                }
            },
            "SPLIT_PANE_PANE_MIN_SIZE_CHANGED",
            oldValue,
            () => ({
                paneId: normalizedPaneId,
                minSizePx: this.getPaneMinSizePx(normalizedPaneId)
            })
        );

        if (!changed) {
            return false;
        }
        if (normalizedPaneId === SPLIT_PANE_DEFAULT_START_PANE_ID) {
            let event = new PropertyEvent(this, "SPLIT_PANE_MIN_START_SIZE_CHANGED", oldValue.minSizePx, this.getPaneMinSizePx(normalizedPaneId));
            this.contextSupport.getSupport(this).executeEvent(event);
        } else if (normalizedPaneId === SPLIT_PANE_DEFAULT_END_PANE_ID) {
            let event = new PropertyEvent(this, "SPLIT_PANE_MIN_END_SIZE_CHANGED", oldValue.minSizePx, this.getPaneMinSizePx(normalizedPaneId));
            this.contextSupport.getSupport(this).executeEvent(event);
        }
        this.constrainPaneSizePx(normalizedPaneId);
        return true;
    }

    setPaneMaxSizePx(paneId, sizePx) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        let normalizedSizePx = normalizeSplitPaneBoundarySizePx(sizePx);
        if (typeof normalizedPaneId === "undefined" || typeof normalizedSizePx === "undefined") {
            return false;
        }
        if (Number.isFinite(normalizedSizePx)) {
            normalizedSizePx = Math.max(this.getPaneMinSizePx(normalizedPaneId), normalizedSizePx);
        }

        let oldValue = {
            paneId: normalizedPaneId,
            maxSizePx: this.getPaneMaxSizePx(normalizedPaneId)
        };
        let changed = this.updatePaneDescriptor(
            normalizedPaneId,
            (descriptor) => {
                descriptor.maxSizePx = Number.isFinite(normalizedSizePx) ? normalizedSizePx : null;
            },
            "SPLIT_PANE_PANE_MAX_SIZE_CHANGED",
            oldValue,
            () => ({
                paneId: normalizedPaneId,
                maxSizePx: this.getPaneMaxSizePx(normalizedPaneId)
            })
        );

        if (!changed) {
            return false;
        }
        if (normalizedPaneId === SPLIT_PANE_DEFAULT_START_PANE_ID) {
            let event = new PropertyEvent(this, "SPLIT_PANE_MAX_START_SIZE_CHANGED", oldValue.maxSizePx, this.getPaneMaxSizePx(normalizedPaneId));
            this.contextSupport.getSupport(this).executeEvent(event);
        }
        this.constrainPaneSizePx(normalizedPaneId);
        return true;
    }

    constrainPaneSizePx(paneId) {
        let currentSizePx = this.getPaneSizePx(paneId);
        if (!Number.isFinite(currentSizePx)) {
            return false;
        }

        let normalizedSizePx = this.normalizePaneSizePx(paneId, currentSizePx);
        if (typeof normalizedSizePx === "undefined" || normalizedSizePx === currentSizePx) {
            return false;
        }
        return this.setPaneSizePx(paneId, normalizedSizePx);
    }

    getPrimarySizePx() {
        return this.getPaneSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID);
    }

    getMinStartSizePx() {
        return this.getPaneMinSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID);
    }

    getMinEndSizePx() {
        return this.getPaneMinSizePx(SPLIT_PANE_DEFAULT_END_PANE_ID);
    }

    getMaxStartSizePx() {
        return this.getPaneMaxSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID);
    }

    normalizePrimarySizePx(sizePx) {
        return this.normalizePaneSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID, sizePx);
    }

    setPrimarySizePx(sizePx) {
        return this.setPaneSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID, sizePx);
    }

    setMinStartSizePx(sizePx) {
        return this.setPaneMinSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID, sizePx);
    }

    setMinEndSizePx(sizePx) {
        return this.setPaneMinSizePx(SPLIT_PANE_DEFAULT_END_PANE_ID, sizePx);
    }

    setMaxStartSizePx(sizePx) {
        return this.setPaneMaxSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID, sizePx);
    }

    constrainPrimarySizePx() {
        return this.constrainPaneSizePx(SPLIT_PANE_DEFAULT_START_PANE_ID);
    }

    canSetPrimarySizePx(sizePx) {
        if (typeof sizePx === "undefined") {
            return false;
        }
        return typeof this.normalizePrimarySizePx(sizePx) !== "undefined";
    }

    applyPaneSizes(paneSizes) {
        let normalizedEntries = normalizePaneSizeEntries(this, paneSizes);
        if (normalizedEntries == null) {
            return false;
        }

        for (let i = 0; i < normalizedEntries.length; i++) {
            this.setPaneSizePx(normalizedEntries[i].paneId, normalizedEntries[i].sizePx);
        }
        return true;
    }

    requestResizeDivider(dividerIndex, paneSizes) {
        let normalizedDividerIndex = Number.isInteger(dividerIndex) && dividerIndex >= 0
            ? dividerIndex
            : 0;
        let normalizedEntries = normalizePaneSizeEntries(this, paneSizes);
        if (normalizedEntries == null) {
            return false;
        }

        return this.requestIntent(SPLIT_PANE_RESIZE, {
            dividerIndex: normalizedDividerIndex,
            paneSizes: normalizedEntries
        }, () => this.applyPaneSizes(normalizedEntries));
    }

    requestSetPrimarySizePx(sizePx) {
        let normalizedSizePx = this.normalizePrimarySizePx(sizePx);
        if (typeof normalizedSizePx === "undefined" || normalizedSizePx == null) {
            return false;
        }

        return this.requestResizeDivider(0, [{
            paneId: SPLIT_PANE_DEFAULT_START_PANE_ID,
            sizePx: normalizedSizePx
        }]);
    }

    requestInsertPane(paneId, index = null, options = {}) {
        let descriptor = normalizeSplitPanePaneDescriptor({
            ...(options != null && typeof options === "object" ? options : {}),
            id: paneId
        });
        let normalizedIndex = normalizePaneInsertIndex(index, this.paneDescriptors.length);
        if (descriptor == null
            || this.hasPane(descriptor.id)
            || typeof normalizedIndex === "undefined") {
            return false;
        }

        let meta = {
            pane: createPaneDescriptorMeta(descriptor)
        };
        if (Number.isInteger(normalizedIndex)) {
            meta.index = normalizedIndex;
        }
        return this.requestIntent(SPLIT_PANE_INSERT_PANE, meta, () => this.insertPane(
            descriptor.id,
            normalizedIndex,
            descriptor
        ));
    }

    requestRemovePane(paneId) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (!this.canRemovePane(normalizedPaneId)) {
            return false;
        }

        return this.requestIntent(SPLIT_PANE_REMOVE_PANE, {
            paneId: normalizedPaneId
        }, () => this.removePane(normalizedPaneId));
    }

    requestSetPaneVisibility(paneId, visible, options = {}) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined"
            || !this.hasPane(normalizedPaneId)
            || typeof visible !== "boolean") {
            return false;
        }
        if (visible !== true && !this.canCollapsePane(normalizedPaneId)) {
            return false;
        }

        let sourceOptions = options != null && typeof options === "object" && !Array.isArray(options)
            ? options
            : {};
        let hasExplicitSize = Object.prototype.hasOwnProperty.call(sourceOptions, "sizePx")
            && sourceOptions.sizePx != null;
        let hasFallbackSize = Object.prototype.hasOwnProperty.call(sourceOptions, "fallbackSizePx")
            && sourceOptions.fallbackSizePx != null;
        let meta = {
            paneId: normalizedPaneId,
            visible: visible === true
        };
        if (visible === true && (hasExplicitSize || hasFallbackSize || this.isPaneCollapsed(normalizedPaneId))) {
            let visibleSizePx = this.resolvePaneVisibleSizePx(
                normalizedPaneId,
                hasExplicitSize
                    ? sourceOptions.sizePx
                    : hasFallbackSize
                        ? sourceOptions.fallbackSizePx
                        : null,
                {
                    preferRememberedSize: !hasExplicitSize && hasFallbackSize
                }
            );
            if (typeof visibleSizePx === "undefined") {
                return false;
            }
            if (hasFallbackSize && !hasExplicitSize) {
                meta.fallbackSizePx = visibleSizePx;
            } else {
                meta.sizePx = visibleSizePx;
            }
        }

        return this.requestIntent(SPLIT_PANE_SET_PANE_VISIBILITY, meta, () => {
            if (visible === true && this.isPaneVisible(normalizedPaneId) && !hasExplicitSize) {
                return true;
            }
            if (visible === true
                && (hasExplicitSize || hasFallbackSize)
                && Number.isFinite(hasExplicitSize ? meta.sizePx : meta.fallbackSizePx)
                && this.getPaneSizePx(normalizedPaneId) === (hasExplicitSize ? meta.sizePx : meta.fallbackSizePx)) {
                return true;
            }
            if (visible !== true && !this.isPaneVisible(normalizedPaneId)) {
                return true;
            }
            return this.setPaneVisibility(normalizedPaneId, visible, sourceOptions);
        });
    }

    requestTogglePaneVisibility(paneId, options = {}) {
        let normalizedPaneId = normalizeSplitPanePaneId(paneId);
        if (typeof normalizedPaneId === "undefined" || !this.hasPane(normalizedPaneId)) {
            return false;
        }
        return this.requestSetPaneVisibility(
            normalizedPaneId,
            !this.isPaneVisible(normalizedPaneId),
            options
        );
    }

    resolveChildPaneRole(role = null) {
        if (role == null || role === "") {
            return toSplitPanePaneRole(SPLIT_PANE_DEFAULT_START_PANE_ID);
        }
        if (role === "secondary") {
            return toSplitPanePaneRole(SPLIT_PANE_DEFAULT_END_PANE_ID);
        }

        let paneIdFromRole = resolveSplitPanePaneIdFromRole(role);
        if (paneIdFromRole != null) {
            return toSplitPanePaneRole(paneIdFromRole);
        }

        let paneId = normalizeSplitPanePaneId(role);
        if (typeof paneId !== "undefined" && this.hasPane(paneId)) {
            return toSplitPanePaneRole(paneId);
        }
        return role;
    }

    insertChild(component, role = null, index = null) {
        let resolvedRole = this.resolveChildPaneRole(role);
        if (!Number.isInteger(index)
            && component != null
            && typeof component.getParent === "function"
            && typeof component.getRole === "function"
            && component.getParent() === this
            && component.getRole() === resolvedRole) {
            return component;
        }
        return super.insertChild(component, resolvedRole, index);
    }

    addTo(role, component) {
        return this.insertChild(component, role);
    }

    getPaneComponents(paneId) {
        let role = toSplitPanePaneRole(paneId);
        return role == null ? [] : super.getChildrenInRole(role).slice();
    }

    getChildrenInRole(role) {
        return super.getChildrenInRole(this.resolveChildPaneRole(role));
    }

    notifyLayoutChanged() {
        let children = this.getChildComponents();
        let handled = false;
        for (let i = 0; i < children.length; i++) {
            handled = notifyComponentLayoutChanged(children[i]) || handled;
        }
        return handled;
    }

    getStartComponents() {
        return this.getPaneComponents(SPLIT_PANE_DEFAULT_START_PANE_ID);
    }

    getEndComponents() {
        return this.getPaneComponents(SPLIT_PANE_DEFAULT_END_PANE_ID);
    }

    applyStateConfig(state = null) {
        let stateConfig = resolveStateConfig(state) || state;
        if (stateConfig == null || typeof stateConfig !== "object") {
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(stateConfig, "orientation")) {
            this.setOrientation(stateConfig.orientation);
        }
        if (Object.prototype.hasOwnProperty.call(stateConfig, "collapseSinglePane")) {
            this.setCollapseSinglePane(stateConfig.collapseSinglePane);
        }
        if (Object.prototype.hasOwnProperty.call(stateConfig, "panes")) {
            this.setPaneDescriptors(stateConfig.panes);
        } else {
            if (Object.prototype.hasOwnProperty.call(stateConfig, "minStartSizePx")) {
                this.setMinStartSizePx(stateConfig.minStartSizePx);
            }
            if (Object.prototype.hasOwnProperty.call(stateConfig, "minEndSizePx")) {
                this.setMinEndSizePx(stateConfig.minEndSizePx);
            }
            if (Object.prototype.hasOwnProperty.call(stateConfig, "maxStartSizePx")) {
                this.setMaxStartSizePx(stateConfig.maxStartSizePx);
            }
            if (Object.prototype.hasOwnProperty.call(stateConfig, "primarySizePx")) {
                this.setPrimarySizePx(stateConfig.primarySizePx);
            }
        }
        return true;
    }

    buildFromEnvironment(environment) {
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
        super.buildFromEnvironment(environment);
    }

    getPaneStateEnvironment() {
        let panes = this.getPaneDescriptors();
        if (isDefaultPanePair(panes) && panes.every((descriptor) => isDefaultPaneDescriptor(descriptor))) {
            return null;
        }

        return panes.map((descriptor) => {
            let pane = {
                id: descriptor.id
            };
            if (Number.isFinite(descriptor.sizePx)) {
                pane.sizePx = descriptor.sizePx;
            }
            if (Number.isFinite(descriptor.minSizePx)) {
                pane.minSizePx = descriptor.minSizePx;
            }
            if (Number.isFinite(descriptor.maxSizePx)) {
                pane.maxSizePx = descriptor.maxSizePx;
            }
            return pane;
        });
    }

    getStateEnvironment() {
        let state = {};
        if (this.getOrientation() !== SPLIT_PANE_DEFAULT_ORIENTATION) {
            state.orientation = this.getOrientation();
        }
        if (!this.shouldCollapseSinglePane()) {
            state.collapseSinglePane = false;
        }
        let panes = this.getPaneStateEnvironment();
        if (panes != null) {
            state.panes = panes;
        }
        return Object.keys(state).length > 0 ? state : null;
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }

    requestIntent(name, meta = {}, fallback = null) {
        return this.requestRuntimeIntent(name, meta, createSplitPaneIntentJobMessage, fallback);
    }

}
