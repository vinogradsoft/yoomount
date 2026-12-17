import {
    assignPluginInstanceId,
    resolvePluginInstanceId
} from "./PluginInstanceIdentity";
import {
    resolvePluginId as resolveRuntimePluginId,
    resolvePluginInstanceId as resolveRuntimePluginInstanceId
} from "./PluginIdentity";

export default class PluginInstanceRegistry {

    constructor() {
        this.instances = [];
        this.instanceSequence = new Map();
    }

    getInstances() {
        return this.instances.slice();
    }

    clear() {
        this.instances.length = 0;
        this.instanceSequence.clear();
    }

    register(instance) {
        this.instances.push(this.prepareInstance(instance));
        return instance;
    }

    remove(instance) {
        let idx = this.resolveInstanceIndex(instance);
        if (idx === -1) {
            return null;
        }
        return this.instances.splice(idx, 1)[0];
    }

    replace(instance) {
        let pluginId = this.resolvePluginId(instance);
        if (pluginId == null) {
            throw new Error("Plugin instance update failed because plugin id is not resolved!");
        }

        let idx = this.resolveInstanceIndex(instance);
        if (idx === -1) {
            throw new Error(pluginId + " plugin instance update failed because such an instance is not registered!");
        }

        let currentInstance = this.instances[idx];
        instance = this.prepareReplacementInstance(currentInstance, instance);
        return this.instances.splice(idx, 1, instance)[0];
    }

    getInstanceByPluginId(pluginId) {
        let matches = this.getInstancesByPluginId(pluginId);
        return matches.length === 1 ? matches[0] : null;
    }

    getInstancesByPluginId(pluginId) {
        if (typeof pluginId !== "string" || pluginId.length < 1) {
            return [];
        }

        return this.instances.filter((item) => this.resolvePluginId(item) === pluginId);
    }

    getInstanceById(instanceId) {
        if (typeof instanceId !== "string" || instanceId.length < 1) {
            return null;
        }

        let idx = this.instances.findIndex((item) => this.resolveInstanceId(item) === instanceId);
        return idx !== -1
            ? this.instances[idx]
            : null;
    }

    getStoredInstance(instance) {
        let idx = this.resolveInstanceIndex(instance);
        return idx !== -1
            ? this.instances[idx]
            : null;
    }

    hasInstance(instance) {
        return this.resolveInstanceIndex(instance) !== -1;
    }

    resolvePluginId(instance) {
        if (typeof instance === "string") {
            return instance;
        }

        return resolveRuntimePluginId(instance);
    }

    resolveInstanceId(instance) {
        return resolvePluginInstanceId(instance);
    }

    resolveInstanceIndex(instance) {
        let idx = this.instances.findIndex((item) => item === instance);
        if (idx !== -1) {
            return idx;
        }

        let instanceId = this.resolveInstanceId(instance);
        if (instanceId != null) {
            idx = this.instances.findIndex((item) => this.resolveInstanceId(item) === instanceId);
            if (idx !== -1) {
                return idx;
            }
        }

        let pluginId = this.resolvePluginId(instance);
        if (pluginId == null) {
            return -1;
        }

        let matches = this.resolveInstanceIndexesByPluginId(pluginId);
        return matches.length === 1 ? matches[0] : -1;
    }

    resolveInstanceIndexesByPluginId(pluginId) {
        if (typeof pluginId !== "string" || pluginId.length < 1) {
            return [];
        }

        let indexes = [];
        for (let i = 0; i < this.instances.length; i++) {
            if (this.resolvePluginId(this.instances[i]) === pluginId) {
                indexes.push(i);
            }
        }

        return indexes;
    }

    prepareInstance(instance) {
        let pluginId = this.resolvePluginId(instance);
        if (pluginId == null) {
            return instance;
        }

        let instanceId = this.resolveInstanceId(instance);
        if (instanceId != null) {
            return instance;
        }

        let configuredInstanceId = resolveRuntimePluginInstanceId(instance);
        assignPluginInstanceId(instance, configuredInstanceId != null ? configuredInstanceId : this.createInstanceId(pluginId));
        return instance;
    }

    prepareReplacementInstance(currentInstance, nextInstance) {
        let currentInstanceId = this.resolveInstanceId(currentInstance);
        if (currentInstanceId != null) {
            assignPluginInstanceId(nextInstance, currentInstanceId);
            return nextInstance;
        }

        return this.prepareInstance(nextInstance);
    }

    createInstanceId(pluginId) {
        let current = this.instanceSequence.get(pluginId) || 0;
        let next = current + 1;
        this.instanceSequence.set(pluginId, next);
        return pluginId + "#" + next;
    }
}
