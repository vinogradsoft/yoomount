import Plugin from "./Plugin";
import {resolveVisualRuntimeProfile} from "../bus/VisualRuntimeProfile";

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

    getPresentation(pluginName, {activateDeferred = false} = {}) {
        let resolver = this.getPluginReferenceResolver();
        return resolver != null && typeof resolver.getPresentation === "function"
            ? resolver.getPresentation(pluginName, {activateDeferred: activateDeferred})
            : null;
    }

    resolvePlugin(pluginName, {activateDeferred = true} = {}) {
        let resolver = this.getPluginReferenceResolver();
        return resolver != null && typeof resolver.resolve === "function"
            ? resolver.resolve(pluginName, {activateDeferred: activateDeferred})
            : null;
    }

    getPluginDefinition(pluginName) {
        let definitionRegistry = this.getPluginDefinitionRegistry();
        return definitionRegistry != null && typeof definitionRegistry.getDefinition === "function"
            ? definitionRegistry.getDefinition(pluginName)
            : null;
    }

    resolveHostRuntimeProfile(pluginName) {
        let owner = this.getOwner();
        return owner != null && typeof owner.getHostedPluginRuntimeProfile === "function"
            ? owner.getHostedPluginRuntimeProfile(pluginName)
            : null;
    }

    resolveRuntimeProfile(pluginName, pluginDefinition = null) {
        return resolveVisualRuntimeProfile(pluginDefinition, {
            requiredProfile: this.resolveHostRuntimeProfile(pluginName)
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

    bindPlugin(pluginName, {activateDeferred = true, currentContainer = null} = {}) {
        let plugin = this.resolvePlugin(pluginName, {activateDeferred: activateDeferred});
        if (plugin == null) {
            return {
                bound: false,
                container: null,
                plugin: null
            };
        }

        let pluginDefinition = this.getPluginDefinition(pluginName);
        let runtimeProfile = this.resolveRuntimeProfile(pluginName, pluginDefinition);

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
