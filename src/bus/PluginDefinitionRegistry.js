import {
    createPluginDefinitionDescriptor,
    resolvePluginDefinitionReferenceInstanceId
} from "./PluginDefinitionDescriptor";

function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export default class PluginDefinitionRegistry {

    constructor(definitions = []) {
        this.definitions = [];
        this.definitionMap = new Map();
        this.definitionInstanceMap = new Map();
        this.registerAll(definitions);
    }

    clear() {
        this.definitions.length = 0;
        this.definitionMap.clear();
        this.definitionInstanceMap.clear();
    }

    registerAll(definitions = []) {
        if (!Array.isArray(definitions)) {
            return this;
        }

        for (let i = 0; i < definitions.length; i++) {
            this.upsert(definitions[i]);
        }

        return this;
    }

    register(input) {
        let definition = this.normalizeDefinition(input);
        if (this.resolveDefinitionIndex(definition) !== -1) {
            throw new Error('Plugin definition "' + definition.pluginId + '" already registered');
        }

        this.definitions.push(definition);
        this.rebuildIndexes();
        return definition;
    }

    update(input) {
        let definition = this.normalizeDefinition(input);
        let idx = this.resolveDefinitionIndex(definition);
        if (idx === -1) {
            throw new Error('Plugin definition "' + definition.pluginId + '" is not registered');
        }

        this.definitions.splice(idx, 1, definition);
        this.rebuildIndexes();
        return definition;
    }

    upsert(input) {
        let definition = this.normalizeDefinition(input);
        let idx = this.resolveDefinitionIndex(definition);
        if (idx === -1) {
            this.definitions.push(definition);
        } else {
            this.definitions.splice(idx, 1, definition);
        }
        this.rebuildIndexes();
        return definition;
    }

    remove(input) {
        let idx = this.resolveDefinitionIndex(input);
        if (idx === -1) {
            return null;
        }

        let removed = this.definitions.splice(idx, 1)[0];
        this.rebuildIndexes();
        return removed;
    }

    getDefinitions() {
        return this.definitions.slice();
    }

    getDefinition(input) {
        let instanceId = this.resolveInstanceId(input);
        if (instanceId != null) {
            let definition = this.definitionInstanceMap.get(instanceId) || null;
            if (definition != null) {
                return definition;
            }
        }

        let resolvedPluginId = this.resolvePluginId(input);
        return resolvedPluginId != null
            ? this.definitionMap.get(resolvedPluginId) || null
            : null;
    }

    getDefinitionsByPluginId(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        if (resolvedPluginId == null) {
            return [];
        }

        return this.definitions.filter((definition) => definition.pluginId === resolvedPluginId);
    }

    requireDefinition(input) {
        let definition = this.getDefinition(input);
        if (definition == null) {
            let pluginId = this.resolvePluginId(input);
            let instanceId = this.resolveInstanceId(input);
            if (instanceId == null && this.getDefinitionsByPluginId(pluginId).length > 1) {
                throw new Error('Plugin definition "' + pluginId + '" is ambiguous; use instanceId');
            }
            throw new Error('Plugin definition "' + pluginId + '" is not registered');
        }
        return definition;
    }

    hasDefinition(pluginId) {
        return this.getDefinition(pluginId) != null;
    }

    resolvePluginId(input) {
        if (typeof input === "string") {
            return input;
        }

        if (input != null && typeof input === "object" && typeof input.pluginId === "string" && input.pluginId.length > 0) {
            return input.pluginId;
        }

        let definition = createPluginDefinitionDescriptor(input);
        return definition != null ? definition.pluginId : null;
    }

    resolveInstanceId(input) {
        return resolvePluginDefinitionReferenceInstanceId(input);
    }

    resolveDefinitionKey(input) {
        let instanceId = this.resolveInstanceId(input);
        if (instanceId != null) {
            return "instance:" + instanceId;
        }

        let pluginId = this.resolvePluginId(input);
        return pluginId != null ? "plugin:" + pluginId : null;
    }

    resolveDefinitionIndex(input) {
        let key = this.resolveDefinitionKey(input);
        if (key == null) {
            return -1;
        }

        return this.definitions.findIndex((item) => this.resolveDefinitionKey(item) === key);
    }

    rebuildIndexes() {
        this.definitionMap = new Map();
        this.definitionInstanceMap = new Map();
        let buckets = new Map();
        for (let i = 0; i < this.definitions.length; i++) {
            let definition = this.definitions[i];
            let pluginId = resolveString(definition != null ? definition.pluginId : null);
            let instanceId = this.resolveInstanceId(definition);
            if (pluginId != null) {
                if (!buckets.has(pluginId)) {
                    buckets.set(pluginId, []);
                }
                buckets.get(pluginId).push(definition);
            }
            if (instanceId != null) {
                this.definitionInstanceMap.set(instanceId, definition);
            }
        }

        for (let [pluginId, definitions] of buckets.entries()) {
            this.definitionMap.set(pluginId, definitions.length === 1 ? definitions[0] : null);
        }
    }

    normalizeDefinition(input) {
        let definition = createPluginDefinitionDescriptor(input);
        if (definition == null || typeof definition.pluginId !== "string" || definition.pluginId.length < 1) {
            throw new Error("PluginDefinitionRegistry requires a resolvable plugin definition");
        }

        return cloneValue(definition);
    }
}
