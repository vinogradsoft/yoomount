import Plugin from "./Plugin";
import {resolveVisualRuntimeProfile} from "../bus/VisualRuntimeProfile";
import {normalizeHostedPluginRef} from "./HostedPluginReference";

function resolveBus(owner) {
    if (owner != null && typeof owner.getBus === "function") {
        return owner.getBus();
    }

    return owner != null && owner.bus != null
        ? owner.bus
        : null;
}

export default class PluginEmbeddingSupport {

    constructor(owner) {
        this.owner = owner;
    }

    getOwner() {
        return this.owner;
    }

    getBus() {
        return resolveBus(this.getOwner());
    }

    getPluginReferenceResolver() {
        let bus = this.getBus();
        return bus != null && typeof bus.getPluginReferenceResolver === "function"
            ? bus.getPluginReferenceResolver()
            : null;
    }

    getPluginDefinitionRegistry() {
        let bus = this.getBus();
        return bus != null && typeof bus.getPluginDefinitionRegistry === "function"
            ? bus.getPluginDefinitionRegistry()
            : null;
    }

    getPresentation(pluginRef, {activateDeferred = false} = {}) {
        let target = normalizeHostedPluginRef(pluginRef);
        let resolver = this.getPluginReferenceResolver();
        return target != null && resolver != null && typeof resolver.getPresentation === "function"
            ? resolver.getPresentation(target, {activateDeferred: activateDeferred})
            : null;
    }

    resolvePlugin(pluginRef, {activateDeferred = true} = {}) {
        let target = normalizeHostedPluginRef(pluginRef);
        let resolver = this.getPluginReferenceResolver();
        return target != null && resolver != null && typeof resolver.resolve === "function"
            ? resolver.resolve(target, {activateDeferred: activateDeferred})
            : null;
    }

    getPluginDefinition(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        let definitionRegistry = this.getPluginDefinitionRegistry();
        return target != null && definitionRegistry != null && typeof definitionRegistry.getDefinition === "function"
            ? definitionRegistry.getDefinition(target)
            : null;
    }

    resolveHostRuntimeProfile(pluginRef) {
        let owner = this.getOwner();
        return owner != null && typeof owner.getHostedPluginRuntimeProfile === "function"
            ? owner.getHostedPluginRuntimeProfile(pluginRef)
            : null;
    }

    resolveRuntimeProfile(pluginRef, pluginDefinition = null) {
        return resolveVisualRuntimeProfile(pluginDefinition, {
            requiredProfile: this.resolveHostRuntimeProfile(pluginRef)
        });
    }

    createPluginContainer(plugin, {
        pluginDefinition = null,
        runtimeProfile = null
    } = {}) {
        let pluginContainer = new Plugin();
        let bus = this.getBus();
        if (bus != null && typeof bus.getSender === "function") {
            pluginContainer.setSender(bus.getSender());
        }
        pluginContainer.setPluginDefinition(pluginDefinition);
        pluginContainer.setRuntimeProfile(runtimeProfile);
        pluginContainer.setPlugin(plugin);
        pluginContainer.setVisible(true);
        return pluginContainer;
    }

    clearPluginContainer(container) {
        if (!(container instanceof Plugin)) {
            return null;
        }

        container.setVisible(false);
        container.setPlugin(null);
        return null;
    }

    bindPlugin(pluginRef, {activateDeferred = true, currentContainer = null} = {}) {
        let target = normalizeHostedPluginRef(pluginRef);
        let plugin = this.resolvePlugin(target, {activateDeferred: activateDeferred});
        if (plugin == null) {
            return {
                bound: false,
                container: null,
                plugin: null
            };
        }

        let pluginDefinition = this.getPluginDefinition(target);
        let runtimeProfile = this.resolveRuntimeProfile(target, pluginDefinition);

        let pluginContainer = currentContainer instanceof Plugin
            ? currentContainer
            : this.createPluginContainer(plugin, {
                pluginDefinition: pluginDefinition,
                runtimeProfile: runtimeProfile
            });
        if (pluginContainer === currentContainer) {
            let bus = this.getBus();
            if (bus != null && typeof bus.getSender === "function") {
                pluginContainer.setSender(bus.getSender());
            }
            pluginContainer.setPluginDefinition(pluginDefinition);
            pluginContainer.setRuntimeProfile(runtimeProfile);
            pluginContainer.setPlugin(plugin);
            pluginContainer.setVisible(true);
        }

        return {
            bound: true,
            container: pluginContainer,
            plugin: plugin
        };
    }
}
