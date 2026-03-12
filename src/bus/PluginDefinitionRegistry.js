import {createPluginDefinitionDescriptor} from "./PluginDefinitionDescriptor";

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

export default class PluginDefinitionRegistry {

    constructor(definitions = []) {
        this.definitions = [];
        this.definitionMap = new Map();
        this.registerAll(definitions);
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
        if (this.definitionMap.has(definition.pluginId)) {
            throw new Error('Plugin definition "' + definition.pluginId + '" already registered');
        }

        this.definitions.push(definition);
        this.definitionMap.set(definition.pluginId, definition);
        return definition;
    }

    update(input) {
        let definition = this.normalizeDefinition(input);
        let idx = this.resolveDefinitionIndex(definition.pluginId);
        if (idx === -1) {
            throw new Error('Plugin definition "' + definition.pluginId + '" is not registered');
        }

        this.definitions.splice(idx, 1, definition);
        this.definitionMap.set(definition.pluginId, definition);
        return definition;
    }

    upsert(input) {
        let definition = this.normalizeDefinition(input);
        let idx = this.resolveDefinitionIndex(definition.pluginId);
        if (idx === -1) {
            this.definitions.push(definition);
        } else {
            this.definitions.splice(idx, 1, definition);
        }
        this.definitionMap.set(definition.pluginId, definition);
        return definition;
    }

    remove(pluginId) {
        let resolvedPluginId = this.resolvePluginId(pluginId);
        let idx = this.resolveDefinitionIndex(resolvedPluginId);
        if (idx === -1) {
            return null;
        }

        let removed = this.definitions.splice(idx, 1)[0];
        this.definitionMap.delete(resolvedPluginId);
        return removed;
    }

    getDefinitions() {
        return this.definitions.slice();
    }

    getDefinition(pluginId) {
        let resolvedPluginId = this.resolvePluginId(pluginId);
        return resolvedPluginId != null
            ? this.definitionMap.get(resolvedPluginId) || null
            : null;
    }

    requireDefinition(pluginId) {
        let definition = this.getDefinition(pluginId);
        if (definition == null) {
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

    resolveDefinitionIndex(pluginId) {
        return this.definitions.findIndex((item) => item != null && item.pluginId === pluginId);
    }

    normalizeDefinition(input) {
        let definition = createPluginDefinitionDescriptor(input);
        if (definition == null || typeof definition.pluginId !== "string" || definition.pluginId.length < 1) {
            throw new Error("PluginDefinitionRegistry requires a resolvable plugin definition");
        }

        return cloneValue(definition);
    }
}
