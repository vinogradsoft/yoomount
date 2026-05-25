import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    INSTRUMENTS_TOGGLE_PLUGIN,
    resolvePlatformUiMessageDescriptor
} from "../../bus/PlatformUiMessageNames";
import {
    INSTRUMENTS_MOVE_ITEM,
    INSTRUMENTS_SELECT_ITEM,
    resolveInstrumentsIntentDescriptor
} from "../InstrumentsIntentNames";
import {
    REGISTER_COMPLETE,
    resolveRuntimeMessageDescriptor
} from "../../bus/RuntimeMessageNames";

export default class InstrumentsTransportAdapter extends ComponentTransportAdapter {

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
                [INSTRUMENTS_MOVE_ITEM]: resolveInstrumentsIntentDescriptor(INSTRUMENTS_MOVE_ITEM),
                [INSTRUMENTS_SELECT_ITEM]: resolveInstrumentsIntentDescriptor(INSTRUMENTS_SELECT_ITEM),
                [INSTRUMENTS_TOGGLE_PLUGIN]: resolvePlatformUiMessageDescriptor(INSTRUMENTS_TOGGLE_PLUGIN)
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
                [INSTRUMENTS_MOVE_ITEM]: this.acceptMoveItem.bind(this),
                [INSTRUMENTS_SELECT_ITEM]: this.acceptSelectItem.bind(this),
                [INSTRUMENTS_TOGGLE_PLUGIN]: this.acceptTogglePlugin.bind(this)
            },
            subscribe: {
                [REGISTER_COMPLETE]: this.handlePluginRegistered.bind(this)
            }
        };
    }

    acceptMoveItem(event) {
        let payload = this.resolveIntentPayload(event);
        let sourceItemId = payload != null && typeof payload.sourceItemId === "string"
            ? payload.sourceItemId
            : null;
        let targetItemId = payload != null && typeof payload.targetItemId === "string"
            ? payload.targetItemId
            : null;
        if (sourceItemId == null || targetItemId == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.moveItemById === "function"
            ? component.moveItemById(sourceItemId, targetItemId, payload.position)
            : false;
    }

    acceptSelectItem(event) {
        let payload = this.resolveIntentPayload(event);
        let itemId = payload != null && typeof payload.itemId === "string"
            ? payload.itemId
            : null;
        if (itemId == null) {
            return false;
        }

        let component = this.getComponent();
        if (component == null || typeof component.selectItemById !== "function") {
            return false;
        }
        if (typeof component.getSelectedItemId === "function" && component.getSelectedItemId() === itemId) {
            return true;
        }
        return component.selectItemById(itemId);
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
