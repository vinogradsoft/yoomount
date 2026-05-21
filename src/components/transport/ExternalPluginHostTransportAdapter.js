import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    REGISTER_COMPLETE,
    resolveRuntimeMessageDescriptor
} from "../../bus/RuntimeMessageNames";

export default class ExternalPluginHostTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "EXTERNAL_PLUGIN_HOST_RUNTIME"
        });
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {},
            publish: {},
            subscribe: {
                [REGISTER_COMPLETE]: resolveRuntimeMessageDescriptor(REGISTER_COMPLETE)
            }
        });
    }

    getTransportHandlers() {
        return {
            accept: {},
            subscribe: {
                [REGISTER_COMPLETE]: this.handlePluginRegistered.bind(this)
            }
        };
    }

    handlePluginRegistered(event) {
        let pluginRef = this.resolvePluginRef(event);
        if (pluginRef == null) {
            return false;
        }
        let component = this.getComponent();
        return component != null && typeof component.handlePluginRegistered === "function"
            ? component.handlePluginRegistered(pluginRef)
            : false;
    }

    resolvePluginRef(event) {
        let meta = event != null && event.meta != null && typeof event.meta === "object"
            ? event.meta
            : null;
        return meta != null && meta.target != null ? meta.target : null;
    }
}
