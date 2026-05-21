import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    INSTRUMENTS_TOGGLE_PLUGIN,
    resolvePlatformUiMessageDescriptor
} from "../../bus/PlatformUiMessageNames";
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
                [INSTRUMENTS_TOGGLE_PLUGIN]: this.acceptTogglePlugin.bind(this)
            },
            subscribe: {
                [REGISTER_COMPLETE]: this.handlePluginRegistered.bind(this)
            }
        };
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

    resolvePlacementPluginRef(event) {
        let meta = event != null && event.meta != null && typeof event.meta === "object"
            ? event.meta
            : null;
        return meta != null && meta.target != null ? meta.target : null;
    }
}
