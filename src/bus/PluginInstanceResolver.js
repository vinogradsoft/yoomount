import {normalizePluginRuntimeTarget} from "./PluginRuntimeTarget";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizePluginReference(ref = null) {
    if (typeof ref === "string") {
        let pluginId = resolveString(ref);
        return pluginId != null
            ? {
                pluginId: pluginId,
                instanceId: null
            }
            : null;
    }

    return normalizePluginRuntimeTarget(ref);
}

export default class PluginInstanceResolver {

    constructor(pluginInstanceRegistry) {
        this.pluginInstanceRegistry = pluginInstanceRegistry;
    }

    getPluginInstanceRegistry() {
        return this.pluginInstanceRegistry;
    }

    resolve(ref = null) {
        let registry = this.getPluginInstanceRegistry();
        if (ref != null && typeof ref === "object" && typeof ref.getName === "function") {
            if (registry != null && typeof registry.getStoredInstance === "function") {
                let stored = registry.getStoredInstance(ref);
                if (stored != null) {
                    return stored;
                }
            }

            let instanceId = registry != null && typeof registry.resolveInstanceId === "function"
                ? registry.resolveInstanceId(ref)
                : null;
            if (instanceId != null) {
                let storedByInstanceId = this.resolveByInstanceId(instanceId);
                if (storedByInstanceId != null) {
                    return storedByInstanceId;
                }
            }

            let pluginId = this.resolvePluginId(ref);
            if (pluginId != null) {
                let storedByPluginId = this.resolveByPluginId(pluginId);
                if (storedByPluginId != null) {
                    return storedByPluginId;
                }
            }

            return ref;
        }

        let reference = normalizePluginReference(ref);
        if (reference == null) {
            return null;
        }

        if (reference.instanceId != null) {
            let instance = this.resolveByInstanceId(reference.instanceId);
            if (instance != null) {
                return instance;
            }
        }

        return reference.pluginId != null
            ? this.resolveByPluginId(reference.pluginId)
            : null;
    }

    resolveByPluginId(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        let registry = this.getPluginInstanceRegistry();
        if (resolvedPluginId == null || registry == null || typeof registry.getInstanceByPluginId !== "function") {
            return null;
        }

        return registry.getInstanceByPluginId(resolvedPluginId);
    }

    resolveByInstanceId(instanceId) {
        let resolvedInstanceId = resolveString(instanceId);
        let registry = this.getPluginInstanceRegistry();
        if (resolvedInstanceId == null || registry == null || typeof registry.getInstanceById !== "function") {
            return null;
        }

        return registry.getInstanceById(resolvedInstanceId);
    }

    resolveAllByPluginId(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        let registry = this.getPluginInstanceRegistry();
        if (resolvedPluginId == null || registry == null || typeof registry.getInstances !== "function") {
            return [];
        }

        if (typeof registry.getInstancesByPluginId === "function") {
            return registry.getInstancesByPluginId(resolvedPluginId);
        }

        let instances = registry.getInstances();
        return instances.filter((instance) => this.resolvePluginId(instance) === resolvedPluginId);
    }

    resolvePluginId(plugin = null) {
        let registry = this.getPluginInstanceRegistry();
        return registry != null && typeof registry.resolvePluginId === "function"
            ? registry.resolvePluginId(plugin)
            : null;
    }
}
