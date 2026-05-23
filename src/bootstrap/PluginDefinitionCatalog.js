import {
    createPluginDefinitionDescriptor,
    resolvePluginDefinitionReferenceInstanceId
} from "../bus/PluginDefinitionDescriptor";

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

export default class PluginDefinitionCatalog {

    constructor(definitions = []) {
        this.definitions = [];
        this.definitionMap = new Map();
        this.definitionInstanceMap = new Map();
        this.registerAll(definitions);
    }

    registerAll(definitions = []) {
        if (!Array.isArray(definitions)) {
            return this;
        }

        for (let i = 0; i < definitions.length; i++) {
            this.register(definitions[i]);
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

    getDefinition(input) {
        let instanceId = this.resolveInstanceId(input);
        if (instanceId != null) {
            let definition = this.definitionInstanceMap.get(instanceId) || null;
            if (definition != null) {
                return definition;
            }
        }

        let pluginId = this.resolvePluginId(input);
        return pluginId != null ? this.definitionMap.get(pluginId) || null : null;
    }

    getDefinitionsByPluginId(pluginId) {
        let resolvedPluginId = typeof pluginId === "string" && pluginId.length > 0 ? pluginId : null;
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
                throw new Error('Plugin definition "' + pluginId + '" is ambiguous in the catalog; use instanceId');
            }
            throw new Error('Plugin definition "' + pluginId + '" is not registered in the catalog');
        }
        return definition;
    }

    hasDefinition(input) {
        return this.getDefinition(input) != null;
    }

    getDefinitions() {
        return this.definitions.slice();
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
            let pluginId = typeof definition.pluginId === "string" && definition.pluginId.length > 0
                ? definition.pluginId
                : null;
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
            throw new Error("PluginDefinitionCatalog.register requires a resolvable plugin definition");
        }

        return cloneValue(definition);
    }
}
