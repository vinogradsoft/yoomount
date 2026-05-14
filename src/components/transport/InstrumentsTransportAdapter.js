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
        let pluginId = event != null && event.meta != null ? event.meta.pluginId : null;
        let component = this.getComponent();
        return component != null && typeof component.togglePluginById === "function"
            ? component.togglePluginById(pluginId)
            : false;
    }

    handlePluginRegistered(event) {
        let pluginId = event != null && event.meta != null ? event.meta.pluginId : null;
        let component = this.getComponent();
        return component != null && typeof component.handlePluginRegistered === "function"
            ? component.handlePluginRegistered(pluginId)
            : false;
    }
}
