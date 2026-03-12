import ComponentRuntimePolicySupport from "../ComponentRuntimePolicySupport";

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

    getName() {
        let component = this.getComponent();
        return component != null && typeof component.getName === "function"
            ? component.getName()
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
