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

function normalizeAssemblyEntry(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let pluginId = resolveString(input.pluginId);
    if (pluginId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        activation: {
            eager: input.activation != null && typeof input.activation.eager === "boolean"
                ? input.activation.eager
                : true
        },
        placementArea: resolveString(input.placementArea),
        menus: Array.isArray(input.menus)
            ? cloneValue(input.menus)
            : [],
        overrides: input.overrides != null && typeof input.overrides === "object"
            ? cloneValue(input.overrides)
            : {}
    };
}

export default class PluginAssemblyRegistry {

    constructor(entries = []) {
        this.entries = [];
        this.entryMap = new Map();
        this.replaceAll(entries);
    }

    replaceAll(entries = []) {
        this.entries = [];
        this.entryMap = new Map();
        this.registerAll(entries);
        return this;
    }

    registerAll(entries = []) {
        if (!Array.isArray(entries)) {
            return this;
        }

        for (let i = 0; i < entries.length; i++) {
            this.upsert(entries[i]);
        }

        return this;
    }

    upsert(input) {
        let entry = this.normalizeEntry(input);
        let idx = this.resolveEntryIndex(entry.pluginId);
        if (idx === -1) {
            this.entries.push(entry);
        } else {
            this.entries.splice(idx, 1, entry);
        }
        this.entryMap.set(entry.pluginId, entry);
        return entry;
    }

    getEntry(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        return resolvedPluginId != null
            ? this.entryMap.get(resolvedPluginId) || null
            : null;
    }

    getEntries() {
        return this.entries.slice();
    }

    normalizeEntry(input) {
        let entry = normalizeAssemblyEntry(input);
        if (entry == null) {
            throw new Error("PluginAssemblyRegistry requires a resolvable plugin assembly entry");
        }

        return cloneValue(entry);
    }

    resolveEntryIndex(pluginId) {
        return this.entries.findIndex((item) => item != null && item.pluginId === pluginId);
    }
}
