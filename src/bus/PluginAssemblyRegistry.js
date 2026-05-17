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

function resolveEntryOwnPluginId(input = null) {
    if (typeof input === "string") {
        return resolveString(input);
    }

    return input != null && typeof input === "object"
        ? resolveString(input.pluginId)
        : null;
}

function resolveEntryTargetPluginId(input = null) {
    let target = input != null && typeof input === "object" && input.target != null && typeof input.target === "object"
        ? input.target
        : null;
    return resolveString(target != null ? target.pluginId : null);
}

function resolveEntryPluginId(input = null) {
    return resolveEntryTargetPluginId(input) || resolveEntryOwnPluginId(input);
}

function resolveEntryInstanceId(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let target = input.target != null && typeof input.target === "object"
        ? input.target
        : null;
    let runtime = input.runtime != null && typeof input.runtime === "object"
        ? input.runtime
        : null;
    let overrides = input.overrides != null && typeof input.overrides === "object"
        ? input.overrides
        : null;
    let overrideRuntime = overrides != null && overrides.runtime != null && typeof overrides.runtime === "object"
        ? overrides.runtime
        : null;

    return resolveString(target != null ? target.instanceId : null)
        || resolveString(target != null ? target.instanceName : null)
        || resolveString(input.instanceId)
        || resolveString(input.instanceName)
        || resolveString(runtime != null ? runtime.instanceId : null)
        || resolveString(runtime != null ? runtime.instanceName : null)
        || resolveString(overrideRuntime != null ? overrideRuntime.instanceId : null)
        || resolveString(overrideRuntime != null ? overrideRuntime.instanceName : null);
}

function collectEntryInstanceIdentityValues(input = null) {
    if (input == null || typeof input !== "object") {
        return [];
    }

    let target = input.target != null && typeof input.target === "object"
        ? input.target
        : null;
    let runtime = input.runtime != null && typeof input.runtime === "object"
        ? input.runtime
        : null;
    let overrides = input.overrides != null && typeof input.overrides === "object"
        ? input.overrides
        : null;
    let overrideRuntime = overrides != null && overrides.runtime != null && typeof overrides.runtime === "object"
        ? overrides.runtime
        : null;

    return [
        resolveString(input.instanceId),
        resolveString(input.instanceName),
        resolveString(target != null ? target.instanceId : null),
        resolveString(target != null ? target.instanceName : null),
        resolveString(runtime != null ? runtime.instanceId : null),
        resolveString(runtime != null ? runtime.instanceName : null),
        resolveString(overrideRuntime != null ? overrideRuntime.instanceId : null),
        resolveString(overrideRuntime != null ? overrideRuntime.instanceName : null)
    ].filter((value) => value != null);
}

function assertEntryTargetPluginIdMatches(input = null, pluginId = null) {
    let targetPluginId = resolveEntryTargetPluginId(input);
    if (pluginId != null && targetPluginId != null && pluginId !== targetPluginId) {
        throw new Error("Plugin assembly target.pluginId must match pluginId");
    }
}

function assertEntryInstanceIdentityMatches(input = null) {
    let values = collectEntryInstanceIdentityValues(input);
    let uniqueValues = new Set(values);
    if (uniqueValues.size > 1) {
        throw new Error("Plugin assembly instance identity fields must agree");
    }
}

function createEntryTarget(pluginId, instanceId = null) {
    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

function hasTopLevelEntryIdentity(input = null) {
    return input != null
        && typeof input === "object"
        && (Object.prototype.hasOwnProperty.call(input, "pluginId")
            || Object.prototype.hasOwnProperty.call(input, "instanceId")
            || Object.prototype.hasOwnProperty.call(input, "instanceName"));
}

function assertNoTopLevelEntryIdentity(input = null) {
    if (hasTopLevelEntryIdentity(input)) {
        throw new Error("Plugin assembly identity must be declared in target");
    }
}

function normalizeEntryPresentation(input = null) {
    let presentation = input != null && input.presentation != null && typeof input.presentation === "object"
        ? cloneValue(input.presentation)
        : {};
    let placementArea = resolveString(presentation.placementArea);

    if (placementArea != null) {
        presentation.placementArea = placementArea;
    } else {
        delete presentation.placementArea;
    }

    return presentation;
}

function hasTopLevelPlacement(input = null) {
    return input != null
        && typeof input === "object"
        && Object.prototype.hasOwnProperty.call(input, "placementArea");
}

function assertNoTopLevelPlacement(input = null) {
    if (hasTopLevelPlacement(input)) {
        throw new Error("Plugin assembly placement must be declared as presentation.placementArea");
    }
}

function assertEntryTargetPluginId(input = null) {
    if (resolveEntryTargetPluginId(input) == null) {
        throw new Error("Plugin assembly target.pluginId is required");
    }
}

function createEntryKey(input = null) {
    assertEntryTargetPluginIdMatches(input, resolveEntryOwnPluginId(input));
    assertEntryInstanceIdentityMatches(input);

    let pluginId = resolveEntryPluginId(input);
    if (pluginId == null) {
        return null;
    }

    let instanceId = resolveEntryInstanceId(input);
    return instanceId != null
        ? "instance:" + instanceId
        : "plugin:" + pluginId;
}

function normalizeAssemblyEntry(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    assertNoTopLevelPlacement(input);
    assertNoTopLevelEntryIdentity(input);
    assertEntryTargetPluginId(input);

    let pluginId = resolveEntryPluginId(input);
    assertEntryInstanceIdentityMatches(input);
    let instanceId = resolveEntryInstanceId(input);

    return {
        target: createEntryTarget(pluginId, instanceId),
        activation: {
            eager: input.activation != null && typeof input.activation.eager === "boolean"
                ? input.activation.eager
                : true
        },
        presentation: normalizeEntryPresentation(input),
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
        let key = createEntryKey(entry);
        let idx = this.resolveEntryIndex(entry);
        if (idx === -1) {
            this.entries.push(entry);
        } else {
            this.entries.splice(idx, 1, entry);
        }
        this.entryMap.set(key, entry);
        return entry;
    }

    getEntry(ref) {
        let key = createEntryKey(ref);
        if (key == null) {
            return null;
        }

        if (key.indexOf("instance:") === 0) {
            return this.entryMap.get(key) || null;
        }

        let matches = this.getEntriesByPluginId(resolveEntryPluginId(ref));
        return matches.length === 1 ? matches[0] : null;
    }

    getEntriesByPluginId(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        if (resolvedPluginId == null) {
            return [];
        }

        return this.entries.filter((entry) => resolveEntryPluginId(entry) === resolvedPluginId);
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

    resolveEntryIndex(ref) {
        let key = createEntryKey(ref);
        if (key == null) {
            return -1;
        }

        return this.entries.findIndex((item) => createEntryKey(item) === key);
    }
}
