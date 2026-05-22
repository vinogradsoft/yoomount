import {
    createPluginDefinitionDescriptor,
    resolvePluginDefinitionInstanceId
} from "./PluginDefinitionDescriptor";
import {
    assignPluginInstanceId,
    resolvePluginInstanceId
} from "./PluginInstanceIdentity";
import {resolveProvisioningInstanceId} from "./PluginProvisioningMeta";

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

function createPluginEntryError(code, message) {
    let error = new Error(message);
    error.code = code;
    return error;
}

function resolveFactory(entryPoint = null) {
    if (typeof entryPoint === "function") {
        return entryPoint;
    }

    return entryPoint != null && typeof entryPoint.createPlugin === "function"
        ? entryPoint.createPlugin
        : null;
}

function isPluginInstanceCandidate(instance = null) {
    return instance != null
        && typeof instance === "object"
        && typeof instance.getName === "function";
}

function attachDefinitionDescriptor(instance, definition = null) {
    if (!isPluginInstanceCandidate(instance) || definition == null || typeof definition !== "object") {
        return instance;
    }

    instance.definitionDescriptor = cloneValue(definition);
    return instance;
}

function resolveRuntimeInstanceId({
    definition = null,
    event = null
} = {}) {
    return resolveProvisioningInstanceId(event)
        || resolvePluginDefinitionInstanceId(definition);
}

function attachRuntimeInstanceId(instance, instanceId = null) {
    let resolvedInstanceId = resolveString(instanceId);
    if (!isPluginInstanceCandidate(instance) || resolvedInstanceId == null) {
        return instance;
    }

    if (resolvePluginInstanceId(instance) !== resolvedInstanceId) {
        assignPluginInstanceId(instance, resolvedInstanceId);
    }
    return instance;
}

function createPluginFactoryContext({
    pluginId = null,
    definition = null,
    event = null,
    instanceId = null
} = {}) {
    return {
        pluginId: resolveString(pluginId),
        instanceId: resolveString(instanceId),
        definition: definition != null ? cloneValue(definition) : null,
        manifest: definition != null && definition.manifest != null
            ? cloneValue(definition.manifest)
            : null,
        registerMeta: definition != null && definition.registerMeta != null
            ? cloneValue(definition.registerMeta)
            : null,
        event: event != null && typeof event === "object"
            ? cloneValue(event)
            : null
    };
}

export function createExternalPluginInstance(entryPoint = null, {
    pluginId = null,
    definition = null,
    event = null
} = {}) {
    let normalizedDefinition = createPluginDefinitionDescriptor(definition) || definition;
    let resolvedPluginId = resolveString(pluginId)
        || resolveString(normalizedDefinition != null ? normalizedDefinition.pluginId : null);
    let resolvedInstanceId = resolveRuntimeInstanceId({
        definition: normalizedDefinition,
        event: event
    });
    let createPlugin = resolveFactory(entryPoint);

    if (createPlugin != null) {
        let instance = createPlugin.call(entryPoint, createPluginFactoryContext({
            pluginId: resolvedPluginId,
            definition: normalizedDefinition,
            event: event,
            instanceId: resolvedInstanceId
        }));

        if (!isPluginInstanceCandidate(instance)) {
            throw createPluginEntryError(
                "PLUGIN_FACTORY_INVALID",
                'Plugin "' + (resolvedPluginId || "unknown") + '" createPlugin() must return a live plugin instance'
            );
        }

        let instancePluginId = resolveString(instance.getName());
        if (resolvedPluginId != null && instancePluginId !== resolvedPluginId) {
            throw createPluginEntryError(
                "PLUGIN_FACTORY_ID_MISMATCH",
                'Plugin "' + resolvedPluginId + '" createPlugin() returned instance "' + instancePluginId + '"'
            );
        }

        attachRuntimeInstanceId(instance, resolvedInstanceId);
        return attachDefinitionDescriptor(instance, normalizedDefinition);
    }

    if (entryPoint != null && typeof entryPoint === "object") {
        throw createPluginEntryError(
            "PLUGIN_FACTORY_MISSING",
            'Plugin "' + (resolvedPluginId || "unknown") + '" must export createPlugin()'
        );
    }

    throw createPluginEntryError(
        "PLUGIN_ENTRY_INVALID",
        'Plugin "' + (resolvedPluginId || "unknown") + '" entry point is not valid'
    );
}
