import ComponentRuntimePolicySupport from "../ComponentRuntimePolicySupport";
import {normalizeRuntimeTransportDescriptors} from "../../bus/RuntimePluginContract";

export default class ComponentTransportAdapter {

    constructor(component, {
        markerBase = "COMPONENT_RUNTIME",
        includeSubscribe = false
    } = {}) {
        this.component = component;
        this.sender = null;
        this.stateAccept = false;
        this.stateSubscribe = false;
        this.runtimePolicy = new ComponentRuntimePolicySupport(component, {
            markerBase: markerBase,
            includeSubscribe: includeSubscribe,
            runtimeParticipant: this
        });
    }

    getComponent() {
        return this.component;
    }

    getPluginId() {
        let component = this.getComponent();
        if (component != null && typeof component.getRuntimePluginId === "function") {
            let pluginId = component.getRuntimePluginId();
            if (typeof pluginId === "string" && pluginId.length > 0) {
                return pluginId;
            }
        }

        // Match Component.createRuntimeTarget even when a bundler renames the class.
        const name = component?.getName?.();
        return typeof name === "string" && name.length > 0 ? name : component?.constructor?.name ?? null;
    }

    getName() {
        let instanceId = this.getInstanceId();
        return instanceId != null ? instanceId : this.getPluginId();
    }

    getInstanceId() {
        let component = this.getComponent();
        if (component == null || typeof component.getRuntimeInstanceId !== "function") {
            return null;
        }

        let instanceId = component.getRuntimeInstanceId();
        return typeof instanceId === "string" && instanceId.length > 0
            ? instanceId
            : null;
    }

    getRuntimeRoom() {
        let component = this.getComponent();
        if (component == null || typeof component.getRuntimeRoom !== "function") {
            return null;
        }

        let room = component.getRuntimeRoom();
        return typeof room === "string" && room.length > 0
            ? room
            : null;
    }

    resolveRuntimeTransportMessageDescriptors(defaultDescriptors = null) {
        let component = this.getComponent();
        if (component != null
            && typeof component.hasRuntimeTransportDescriptors === "function"
            && component.hasRuntimeTransportDescriptors()
            && typeof component.getRuntimeTransportDescriptors === "function") {
            return component.getRuntimeTransportDescriptors();
        }

        return defaultDescriptors != null && typeof defaultDescriptors === "object"
            ? normalizeRuntimeTransportDescriptors(defaultDescriptors, {
                room: this.getRuntimeRoom()
            })
            : {
                accept: {},
                publish: {},
                subscribe: {}
            };
    }

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors();
    }

    resolveMessageMeta(event) {
        return event != null
            && typeof event === "object"
            && event.meta != null
            && typeof event.meta === "object"
            && !Array.isArray(event.meta)
            ? event.meta
            : null;
    }

    getType() {
        let component = this.getComponent();
        return component != null && typeof component.getType === "function"
            ? component.getType()
            : "system";
    }

    setSender(sender) {
        this.sender = sender || null;
        let component = this.getComponent();
        if (component != null && typeof component.setSender === "function") {
            // Use the same routes as this adapter, including its defaults. Standalone senders remain unrestricted.
            const accept = this.sender?.getBus?.() ? this.getTransportMessageDescriptors().accept : null;
            component.setSender(this.sender, accept);
        }
        return this.sender;
    }

    getSender() {
        return this.sender;
    }

    setStateAccept(state) {
        this.stateAccept = state === true;
        return this.stateAccept;
    }

    getStateAccept() {
        return this.stateAccept;
    }

    setStateSubscribe(state) {
        this.stateSubscribe = state === true;
        return this.stateSubscribe;
    }

    getStateSubscribe() {
        return this.stateSubscribe;
    }

    getCapabilityDeclarations() {
        let component = this.getComponent();
        if (component != null
            && typeof component.hasRuntimeCapabilityDeclarations === "function"
            && component.hasRuntimeCapabilityDeclarations()
            && typeof component.getRuntimeCapabilityDeclarations === "function") {
            return component.getRuntimeCapabilityDeclarations();
        }

        if (component == null || typeof component.getCapabilityDeclarations !== "function") {
            return [];
        }

        let declarations = component.getCapabilityDeclarations();
        return Array.isArray(declarations) ? declarations : [];
    }

    getCapabilityApi(capabilityName) {
        let component = this.getComponent();
        return component != null && typeof component.getCapabilityApi === "function"
            ? component.getCapabilityApi(capabilityName)
            : null;
    }

    getSupportedRuntimeProfiles() {
        return [this.getDefaultRuntimeProfile()];
    }

    getDefaultRuntimeProfile() {
        return "dom-bound";
    }

    getRuntimeProfile() {
        return this.getDefaultRuntimeProfile();
    }
}
