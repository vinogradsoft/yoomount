import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    PALETTES_TOGGLE_PLUGIN,
    resolvePlatformUiMessageDescriptor
} from "../../bus/PlatformUiMessageNames";
import {
    PALETTES_MOVE_SLOT,
    PALETTES_RESIZE_PANEL,
    PALETTES_RESIZE_SLOT,
    PALETTES_SELECT_SLOT,
    PALETTES_SET_SIZE_MODE,
    PALETTES_TOGGLE_SLOT_SELECTION,
    resolvePalettesIntentDescriptor
} from "../PalettesIntentNames";
import {normalizePalettesPanelWidthPx} from "../PalettesModel";
import {normalizeSlotHeightPx} from "../SlotModel";
import {
    REGISTER_COMPLETE,
    resolveRuntimeMessageDescriptor
} from "../../bus/RuntimeMessageNames";

export default class PalettesTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "PANEL_RUNTIME"
        });
    }

    getSupportedRuntimeProfiles() {
        return ["panel-docked"];
    }

    getDefaultRuntimeProfile() {
        return "panel-docked";
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [PALETTES_MOVE_SLOT]: resolvePalettesIntentDescriptor(PALETTES_MOVE_SLOT),
                [PALETTES_SELECT_SLOT]: resolvePalettesIntentDescriptor(PALETTES_SELECT_SLOT),
                [PALETTES_TOGGLE_SLOT_SELECTION]: resolvePalettesIntentDescriptor(PALETTES_TOGGLE_SLOT_SELECTION),
                [PALETTES_SET_SIZE_MODE]: resolvePalettesIntentDescriptor(PALETTES_SET_SIZE_MODE),
                [PALETTES_RESIZE_SLOT]: resolvePalettesIntentDescriptor(PALETTES_RESIZE_SLOT),
                [PALETTES_RESIZE_PANEL]: resolvePalettesIntentDescriptor(PALETTES_RESIZE_PANEL),
                [PALETTES_TOGGLE_PLUGIN]: resolvePlatformUiMessageDescriptor(PALETTES_TOGGLE_PLUGIN)
            },
            publish: {},
            subscribe: {
                [REGISTER_COMPLETE]: resolveRuntimeMessageDescriptor(REGISTER_COMPLETE)
            }
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [PALETTES_MOVE_SLOT]: this.acceptMoveSlot.bind(this),
                [PALETTES_SELECT_SLOT]: this.acceptSelectSlot.bind(this),
                [PALETTES_TOGGLE_SLOT_SELECTION]: this.acceptToggleSlotSelection.bind(this),
                [PALETTES_SET_SIZE_MODE]: this.acceptSetSizeMode.bind(this),
                [PALETTES_RESIZE_SLOT]: this.acceptResizeSlot.bind(this),
                [PALETTES_RESIZE_PANEL]: this.acceptResizePanel.bind(this),
                [PALETTES_TOGGLE_PLUGIN]: this.acceptTogglePlugin.bind(this)
            },
            subscribe: {
                [REGISTER_COMPLETE]: this.handlePluginRegistered.bind(this)
            }
        };
    }

    acceptMoveSlot(event) {
        let component = this.getComponent();
        if (component == null) {
            return false;
        }

        let payload = this.resolveIntentMeta(event);
        if (payload != null
            && typeof payload.sourceSlotId === "string"
            && typeof payload.targetSlotId === "string"
            && typeof component.moveSlotById === "function") {
            return component.moveSlotById(payload.sourceSlotId, payload.targetSlotId, payload.position);
        }

        let slotId = payload != null && typeof payload.slotId === "string"
            ? payload.slotId
            : payload != null && typeof payload.sourceSlotId === "string"
                ? payload.sourceSlotId
                : null;
        let toIndex = payload != null && Number.isInteger(payload.toIndex)
            ? payload.toIndex
            : payload != null && Number.isInteger(payload.index)
                ? payload.index
                : null;
        if (slotId != null && toIndex != null && typeof component.moveSlotToIndex === "function") {
            return component.moveSlotToIndex(slotId, toIndex);
        }

        if (payload != null
            && Number.isInteger(payload.fromIndex)
            && Number.isInteger(payload.toIndex)
            && typeof component.getSlot === "function"
            && typeof component.moveSlotToIndex === "function") {
            let sourceSlot = component.getSlot(payload.fromIndex);
            let sourceSlotId = sourceSlot != null && typeof sourceSlot.getId === "function"
                ? sourceSlot.getId()
                : null;
            return typeof sourceSlotId === "string" && sourceSlotId.length > 0
                ? component.moveSlotToIndex(sourceSlotId, payload.toIndex)
                : false;
        }

        return false;
    }

    acceptSelectSlot(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let slotId = payload != null && typeof payload.slotId === "string"
            ? payload.slotId
            : null;
        return component != null && typeof component.selectSlotById === "function"
            ? component.selectSlotById(slotId)
            : false;
    }

    acceptToggleSlotSelection(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let slotId = payload != null && typeof payload.slotId === "string"
            ? payload.slotId
            : null;
        return component != null && typeof component.toggleSlotSelectionById === "function"
            ? component.toggleSlotSelectionById(slotId)
            : false;
    }

    acceptSetSizeMode(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let sizeMode = payload != null && typeof payload.sizeMode === "string"
            ? payload.sizeMode
            : null;
        return sizeMode != null && component != null && typeof component.setSizeMode === "function"
            ? component.setSizeMode(sizeMode)
            : false;
    }

    acceptResizeSlot(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let slotId = payload != null && typeof payload.slotId === "string"
            ? payload.slotId
            : null;
        let hasHeightPx = payload != null && Object.prototype.hasOwnProperty.call(payload, "heightPx");
        let normalizedHeightPx = hasHeightPx
            ? normalizeSlotHeightPx(payload.heightPx)
            : undefined;
        if (slotId == null
            || typeof normalizedHeightPx === "undefined"
            || component == null
            || typeof component.setSlotHeightPx !== "function") {
            return false;
        }

        return typeof component.getSlotHeightPx === "function"
            && component.getSlotHeightPx(slotId) === normalizedHeightPx
            ? true
            : component.setSlotHeightPx(slotId, normalizedHeightPx);
    }

    acceptResizePanel(event) {
        let component = this.getComponent();
        let payload = this.resolveIntentMeta(event);
        let hasWidthPx = payload != null && Object.prototype.hasOwnProperty.call(payload, "widthPx");
        let normalizedWidthPx = hasWidthPx
            ? normalizePalettesPanelWidthPx(payload.widthPx)
            : undefined;
        if (typeof normalizedWidthPx === "undefined"
            || component == null
            || typeof component.setPanelWidthPx !== "function") {
            return false;
        }

        return typeof component.getPanelWidthPx === "function"
            && component.getPanelWidthPx() === normalizedWidthPx
            ? true
            : component.setPanelWidthPx(normalizedWidthPx);
    }

    acceptTogglePlugin(event) {
        let pluginRef = this.resolvePlacementPluginRef(event);
        if (pluginRef == null) {
            return false;
        }
        let component = this.getComponent();
        return component != null && typeof component.togglePlugin === "function"
            ? component.togglePlugin(pluginRef)
            : false;
    }

    handlePluginRegistered(event) {
        let pluginRef = this.resolvePlacementPluginRef(event);
        if (pluginRef == null) {
            return false;
        }
        let component = this.getComponent();
        return component != null && typeof component.handlePluginRegistered === "function"
            ? component.handlePluginRegistered(pluginRef)
            : false;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }

    resolvePlacementPluginRef(event) {
        let meta = this.resolveMessageMeta(event);
        return meta != null && meta.target != null ? meta.target : null;
    }
}
