import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    PALETTES_TOGGLE_PLUGIN,
    resolvePlatformUiMessageDescriptor
} from "../../bus/PlatformUiMessageNames";
import {
    PALETTES_MOVE_SLOT,
    resolvePalettesIntentDescriptor
} from "../PalettesIntentNames";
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

        let payload = this.resolveIntentPayload(event);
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

    resolveIntentPayload(event) {
        if (event == null || typeof event !== "object") {
            return {};
        }
        if (event.meta != null && typeof event.meta === "object") {
            return event.meta;
        }
        if (event.payload != null && typeof event.payload === "object") {
            return event.payload;
        }
        return event;
    }

    resolvePlacementPluginRef(event) {
        let meta = event != null && event.meta != null && typeof event.meta === "object"
            ? event.meta
            : null;
        return meta != null && meta.target != null ? meta.target : null;
    }
}
