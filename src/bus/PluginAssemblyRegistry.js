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

function normalizeTargetObject(target = null) {
    if (target == null || typeof target !== "object") {
        return null;
    }

    let pluginId = resolveString(target.pluginId);
    let instanceId = resolveString(target.instanceId) || resolveString(target.instanceName);
    if (pluginId == null && instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

function normalizeReference(ref = null) {
    if (typeof ref === "string") {
        let pluginId = resolveString(ref);
        return pluginId != null
            ? {
                pluginId: pluginId,
                instanceId: null
            }
            : null;
    }

    if (ref == null || typeof ref !== "object") {
        return null;
    }

    let target = ref.target != null && typeof ref.target === "object"
        ? normalizeTargetObject(ref.target)
        : null;
    let ownPluginId = resolveString(ref.pluginId);
    let ownInstanceId = resolveString(ref.instanceId) || resolveString(ref.instanceName);

    if (target != null && ownPluginId != null && target.pluginId != null && ownPluginId !== target.pluginId) {
        throw new Error("Plugin assembly reference target.pluginId must match pluginId");
    }
    if (target != null && ownInstanceId != null && target.instanceId != null && ownInstanceId !== target.instanceId) {
        throw new Error("Plugin assembly reference target.instanceId must match instanceId");
    }

    let pluginId = target != null && target.pluginId != null ? target.pluginId : ownPluginId;
    let instanceId = target != null && target.instanceId != null ? target.instanceId : ownInstanceId;
    if (pluginId == null && instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

function resolveEntryTarget(input = null) {
    return input != null && typeof input === "object"
        ? normalizeTargetObject(input.target)
        : null;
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
        resolveString(target != null ? target.instanceId : null),
        resolveString(target != null ? target.instanceName : null),
        resolveString(runtime != null ? runtime.instanceId : null),
        resolveString(runtime != null ? runtime.instanceName : null),
        resolveString(overrideRuntime != null ? overrideRuntime.instanceId : null),
        resolveString(overrideRuntime != null ? overrideRuntime.instanceName : null)
    ].filter((value) => value != null);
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
    let target = resolveEntryTarget(input);
    if (target == null || target.pluginId == null) {
        throw new Error("Plugin assembly target.pluginId is required");
    }
}

function createReferenceKey(ref = null) {
    let target = normalizeReference(ref);
    if (target == null) {
        return null;
    }

    return target.instanceId != null
        ? "instance:" + target.instanceId
        : target.pluginId != null
            ? "plugin:" + target.pluginId
            : null;
}

function normalizeAssemblyEntry(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    assertNoTopLevelPlacement(input);
    assertNoTopLevelEntryIdentity(input);
    assertEntryTargetPluginId(input);

    let target = resolveEntryTarget(input);
    assertEntryInstanceIdentityMatches(input);

    return {
        target: createEntryTarget(target.pluginId, target.instanceId),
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
        let key = createReferenceKey(entry);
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
        let key = createReferenceKey(ref);
        if (key == null) {
            return null;
        }

        if (key.indexOf("instance:") === 0) {
            return this.entryMap.get(key) || null;
        }

        let target = normalizeReference(ref);
        let matches = this.getEntriesByPluginId(target != null ? target.pluginId : null);
        return matches.length === 1 ? matches[0] : null;
    }

    getEntriesByPluginId(pluginId) {
        let resolvedPluginId = resolveString(pluginId);
        if (resolvedPluginId == null) {
            return [];
        }

        return this.entries.filter((entry) => {
            let target = resolveEntryTarget(entry);
            return target != null && target.pluginId === resolvedPluginId;
        });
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
        let key = createReferenceKey(ref);
        if (key == null) {
            return -1;
        }

        return this.entries.findIndex((item) => createReferenceKey(item) === key);
    }
}
