import {createPluginDefinitionDescriptor} from "../bus/PluginDefinitionDescriptor";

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
        let definition = createPluginDefinitionDescriptor(input);
        if (definition == null || typeof definition.pluginId !== "string" || definition.pluginId.length < 1) {
            throw new Error("PluginDefinitionCatalog.register requires a resolvable plugin definition");
        }

        if (this.definitionMap.has(definition.pluginId)) {
            throw new Error('Plugin definition "' + definition.pluginId + '" already registered');
        }

        let storedDefinition = cloneValue(definition);
        this.definitions.push(storedDefinition);
        this.definitionMap.set(storedDefinition.pluginId, storedDefinition);
        return storedDefinition;
    }

    getDefinition(pluginId) {
        if (typeof pluginId !== "string" || pluginId.length < 1) {
            return null;
        }

        return this.definitionMap.get(pluginId) || null;
    }

    requireDefinition(pluginId) {
        let definition = this.getDefinition(pluginId);
        if (definition == null) {
            throw new Error('Plugin definition "' + pluginId + '" is not registered in the catalog');
        }
        return definition;
    }

    hasDefinition(pluginId) {
        return this.getDefinition(pluginId) != null;
    }

    getDefinitions() {
        return this.definitions.slice();
    }
}
