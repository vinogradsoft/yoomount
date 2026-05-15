import {PLUGIN_RUNTIME_STATES} from "./PluginRuntimeDescriptor";
import {
    resolveAcceptedMessageNames,
    resolveDeferredMessageOptions,
    resolveDeferredPolicy,
    resolvePublishedMessageNames
} from "./PluginDefinitionDescriptor";

export default class DeferredPluginEndpoint {

    constructor(pluginId, runtime, {
        instanceId = null,
        definition = null
    } = {}) {
        this.pluginId = pluginId;
        this.instanceId = typeof instanceId === "string" && instanceId.length > 0
            ? instanceId
            : null;
        this.definitionDescriptor = definition != null && typeof definition === "object"
            ? definition
            : null;
        this.runtime = runtime;
        this.sender = null;
        this.transportHandlers = null;
    }

    getPluginId() {
        return this.pluginId;
    }

    getName() {
        return this.pluginId;
    }

    getInstanceName() {
        return this.instanceId;
    }

    getType() {
        let definition = this.getDefinitionDescriptor();
        return definition != null && typeof definition.pluginType === "string"
            ? definition.pluginType
            : "hidden";
    }

    setSender(sender) {
        this.sender = sender;
    }

    getInstanceId() {
        return this.instanceId;
    }

    isReady() {
        return false;
    }

    getRuntimeState() {
        return PLUGIN_RUNTIME_STATES.DEFERRED;
    }

    isDeferredEndpoint() {
        return true;
    }

    getDefinitionDescriptor() {
        if (this.definitionDescriptor != null) {
            return this.definitionDescriptor;
        }

        return this.runtime != null && typeof this.runtime.getDefinition === "function"
            ? this.runtime.getDefinition(this.pluginId)
            : null;
    }

    getTransportHandlers() {
        if (this.transportHandlers != null) {
            return this.transportHandlers;
        }

        let accept = {};
        let messageNames = resolveAcceptedMessageNames(this.getDefinitionDescriptor());
        for (let i = 0; i < messageNames.length; i++) {
            accept[messageNames[i]] = this.accept;
        }

        this.transportHandlers = {
            accept: accept,
            subscribe: {}
        };
        return this.transportHandlers;
    }

    getDeferredPolicy(messageName) {
        return resolveDeferredPolicy(this.getDefinitionDescriptor(), messageName);
    }

    getDeferredMessageOptions(messageName) {
        return resolveDeferredMessageOptions(this.getDefinitionDescriptor(), messageName);
    }

    accept(message) {
        if (this.runtime == null || typeof this.runtime.handleDeferredAccept !== "function") {
            return;
        }
        this.runtime.handleDeferredAccept(this, message);
    }
}
