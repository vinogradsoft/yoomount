import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    EXTERNAL_PLUGIN_HOST_HIDE,
    EXTERNAL_PLUGIN_HOST_SHOW,
    EXTERNAL_PLUGIN_HOST_TOGGLE,
    resolvePlatformUiMessageDescriptor
} from "../../bus/PlatformUiMessageNames";
import {
    REGISTER_COMPLETE,
    resolveRuntimeMessageDescriptor
} from "../../bus/RuntimeMessageNames";
import {normalizePluginRuntimeTarget} from "../../bus/PluginRuntimeTarget";

export default class ExternalPluginHostTransportAdapter extends ComponentTransportAdapter {

    constructor(component) {
        super(component, {
            markerBase: "EXTERNAL_PLUGIN_HOST_RUNTIME"
        });
    }

    getDefaultRuntimeProfile() {
        return "always-active";
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [EXTERNAL_PLUGIN_HOST_SHOW]: resolvePlatformUiMessageDescriptor(EXTERNAL_PLUGIN_HOST_SHOW),
                [EXTERNAL_PLUGIN_HOST_HIDE]: resolvePlatformUiMessageDescriptor(EXTERNAL_PLUGIN_HOST_HIDE),
                [EXTERNAL_PLUGIN_HOST_TOGGLE]: resolvePlatformUiMessageDescriptor(EXTERNAL_PLUGIN_HOST_TOGGLE)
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
                [EXTERNAL_PLUGIN_HOST_SHOW]: this.acceptShow.bind(this),
                [EXTERNAL_PLUGIN_HOST_HIDE]: this.acceptHide.bind(this),
                [EXTERNAL_PLUGIN_HOST_TOGGLE]: this.acceptToggle.bind(this)
            },
            subscribe: {
                [REGISTER_COMPLETE]: this.handlePluginRegistered.bind(this)
            }
        };
    }

    acceptShow(event) {
        return this.setHostVisible(event, true);
    }

    acceptHide(event) {
        return this.setHostVisible(event, false);
    }

    acceptToggle(event) {
        if (!this.matchesRuntimeTarget(event)) {
            return false;
        }
        let component = this.getComponent();
        if (component == null || typeof component.isVisible !== "function" || typeof component.setVisible !== "function") {
            return false;
        }
        return component.setVisible(!component.isVisible());
    }

    setHostVisible(event, visible) {
        if (!this.matchesRuntimeTarget(event)) {
            return false;
        }
        let component = this.getComponent();
        if (component == null || typeof component.isVisible !== "function" || typeof component.setVisible !== "function") {
            return false;
        }
        if (component.isVisible() === visible) {
            return true;
        }
        return component.setVisible(visible);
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

    matchesRuntimeTarget(event) {
        let target = normalizePluginRuntimeTarget(this.resolvePluginRef(event));
        if (target == null) {
            return false;
        }

        let pluginId = this.getPluginId();
        let instanceId = this.getInstanceId();
        if (target.pluginId != null && target.pluginId !== pluginId) {
            return false;
        }
        if (instanceId != null) {
            return target.instanceId === instanceId;
        }
        return target.instanceId == null && target.pluginId === pluginId;
    }
}
