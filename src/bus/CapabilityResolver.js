import {resolveDeclaredCapabilities} from "./PluginCapabilityDescriptor";
import {
    resolvePluginDefinitionDescriptor,
    resolvePluginDefinitionInstanceId
} from "./PluginDefinitionDescriptor";
import {
    createPluginRuntimeDescriptor,
    PLUGIN_RUNTIME_STATES
} from "./PluginRuntimeDescriptor";

const DEFAULT_OPTIONS = Object.freeze({
    scope: null,
    room: null,
    preferPluginId: null,
    preferInstanceId: null,
    allowDeferred: false,
    requireReady: true
});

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

function normalizeOptions(options = {}) {
    let normalized = options != null && typeof options === "object"
        ? {
            ...DEFAULT_OPTIONS,
            ...options
        }
        : {
            ...DEFAULT_OPTIONS
        };

    normalized.scope = resolveString(normalized.scope);
    normalized.room = resolveString(normalized.room);
    normalized.preferPluginId = resolveString(normalized.preferPluginId);
    normalized.preferInstanceId = resolveString(normalized.preferInstanceId);
    normalized.allowDeferred = normalized.allowDeferred === true;
    normalized.requireReady = normalized.requireReady !== false;

    return normalized;
}

function resolveCapabilityQuery(input = null, options = {}) {
    let rawOptions = options != null && typeof options === "object" ? options : {};
    if (input != null && typeof input === "object") {
        let requirementOptions = {};
        let scope = resolveString(input.scope);
        let room = resolveString(input.room);
        if (scope != null) {
            requirementOptions.scope = scope;
        }
        if (room != null) {
            requirementOptions.room = room;
        }
        return {
            name: resolveString(input.name),
            options: normalizeOptions({
                ...requirementOptions,
                ...rawOptions
            })
        };
    }

    return {
        name: resolveString(input),
        options: normalizeOptions(rawOptions)
    };
}

function createCapabilityError(code, capabilityName, descriptors = [], extra = {}) {
    let error = new Error(code + ': ' + capabilityName);
    error.code = code;
    error.capabilityName = capabilityName;
    error.matches = descriptors.map((descriptor) => ({
        pluginId: descriptor != null && descriptor.provider != null ? descriptor.provider.pluginId : null,
        instanceId: descriptor != null && descriptor.provider != null ? descriptor.provider.instanceId : null
    }));
    Object.assign(error, extra);
    return error;
}

function resolveStateFromDeferredRecord(definition, record = null) {
    if (record != null) {
        if (record.definitionState === "failed" || record.activationState === "failed") {
            return PLUGIN_RUNTIME_STATES.FAILED;
        }

        if (record.endpointState === "deferred"
            || record.endpointState === "handoff"
            || record.activationState === "activating"
            || record.definitionState === "activating") {
            return PLUGIN_RUNTIME_STATES.DEFERRED;
        }
    }

    return definition != null
        && definition.runtime != null
        && definition.runtime.lazyLoad === true
        ? PLUGIN_RUNTIME_STATES.DEFERRED
        : PLUGIN_RUNTIME_STATES.UNLOADED;
}

function resolveVisual(definition = null, runtimeDescriptor = null) {
    let pluginType = runtimeDescriptor != null && typeof runtimeDescriptor.pluginType === "string"
        ? runtimeDescriptor.pluginType
        : definition != null && typeof definition.pluginType === "string"
            ? definition.pluginType
            : null;
    return pluginType === "visible";
}

export default class CapabilityResolver {

    constructor(pluginDefinitionRegistry, pluginInstanceResolver, deferredRuntime = null) {
        this.pluginDefinitionRegistry = pluginDefinitionRegistry;
        this.pluginInstanceResolver = pluginInstanceResolver;
        this.deferredRuntime = deferredRuntime;
    }

    describe(capabilityName, options = {}) {
        let query = resolveCapabilityQuery(capabilityName, options);
        return this.applyFilters(this.collectDescriptors(query.name), query.options);
    }

    has(capabilityName, options = {}) {
        return this.describe(capabilityName, options).length > 0;
    }

    resolve(capabilityName, options = {}) {
        let query = resolveCapabilityQuery(capabilityName, options);
        let descriptors = this.applyFilters(this.collectDescriptors(query.name), query.options);

        if (descriptors.length === 0) {
            return null;
        }

        if (descriptors.length > 1) {
            throw createCapabilityError("CAPABILITY_AMBIGUOUS", query.name, descriptors);
        }

        return this.createResolution(descriptors[0]);
    }

    resolveAll(capabilityName, options = {}) {
        let query = resolveCapabilityQuery(capabilityName, options);
        let descriptors = this.applyFilters(this.collectDescriptors(query.name), query.options);
        let resolutions = [];

        for (let i = 0; i < descriptors.length; i++) {
            let resolution = this.createResolution(descriptors[i]);
            if (resolution != null) {
                resolutions.push(resolution);
            }
        }

        return resolutions;
    }

    require(capabilityName, options = {}) {
        let query = resolveCapabilityQuery(capabilityName, options);
        let descriptors = this.collectDescriptors(query.name);
        if (descriptors.length === 0) {
            throw createCapabilityError("CAPABILITY_NOT_FOUND", query.name);
        }

        let filtered = this.applyFilters(descriptors, query.options);
        if (filtered.length === 0) {
            throw createCapabilityError("CAPABILITY_NOT_READY", query.name, descriptors);
        }

        if (filtered.length > 1) {
            throw createCapabilityError("CAPABILITY_AMBIGUOUS", query.name, filtered);
        }

        let resolution = this.createResolution(filtered[0]);
        if (resolution == null) {
            throw createCapabilityError("CAPABILITY_NOT_READY", query.name, filtered);
        }

        return resolution;
    }

    collectDescriptors(capabilityName) {
        let name = resolveString(capabilityName);
        if (name == null) {
            return [];
        }

        let descriptors = [];
        let liveDefinitionKeys = this.collectLiveInstanceDescriptors(name, descriptors);
        let definitions = this.pluginDefinitionRegistry != null && typeof this.pluginDefinitionRegistry.getDefinitions === "function"
            ? this.pluginDefinitionRegistry.getDefinitions()
            : [];

        for (let i = 0; i < definitions.length; i++) {
            let definition = definitions[i];
            if (definition == null || liveDefinitionKeys.has(this.createDefinitionKey(definition))) {
                continue;
            }

            this.appendCapabilityDescriptors(name, definition, [this.createProviderEntryFromDefinition(definition)], descriptors);
        }

        return descriptors;
    }

    collectLiveInstanceDescriptors(capabilityName, descriptors) {
        let liveDefinitionKeys = new Set();
        let instances = this.getLivePluginInstances();

        for (let i = 0; i < instances.length; i++) {
            let instance = instances[i];
            let definition = this.resolveInstanceDefinition(instance);
            if (definition == null) {
                continue;
            }

            liveDefinitionKeys.add(this.createDefinitionKey(definition));
            this.appendCapabilityDescriptors(
                capabilityName,
                definition,
                [this.createProviderEntryFromInstance(definition, instance)],
                descriptors
            );
        }

        return liveDefinitionKeys;
    }

    getLivePluginInstances() {
        let registry = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.getPluginInstanceRegistry === "function"
            ? this.pluginInstanceResolver.getPluginInstanceRegistry()
            : null;
        return registry != null && typeof registry.getInstances === "function"
            ? registry.getInstances()
            : [];
    }

    resolveInstanceDefinition(instance) {
        let instanceDefinition = resolvePluginDefinitionDescriptor(instance);
        if (instanceDefinition != null) {
            return instanceDefinition;
        }

        let pluginId = this.resolvePluginId(instance);
        if (pluginId == null
            || this.pluginDefinitionRegistry == null
            || typeof this.pluginDefinitionRegistry.getDefinition !== "function") {
            return null;
        }

        let instanceId = this.resolveInstanceId(instance);
        return this.pluginDefinitionRegistry.getDefinition(instanceId != null
            ? {
                pluginId: pluginId,
                instanceId: instanceId
            }
            : pluginId);
    }

    appendCapabilityDescriptors(capabilityName, definition, providerEntries, descriptors) {
        let capabilities = resolveDeclaredCapabilities(definition);
        if (capabilities.length === 0) {
            return;
        }

        for (let i = 0; i < capabilities.length; i++) {
            let capability = capabilities[i];
            if (capability.name !== capabilityName) {
                continue;
            }

            for (let j = 0; j < providerEntries.length; j++) {
                descriptors.push({
                    capability: cloneValue(capability),
                    provider: cloneValue(providerEntries[j].provider),
                    ready: providerEntries[j].ready === true,
                    deferred: providerEntries[j].deferred === true
                });
            }
        }
    }

    createProviderEntryFromInstance(definition, instance) {
        let runtimeDescriptor = createPluginRuntimeDescriptor(instance, {
            definition: definition
        });
        let state = typeof runtimeDescriptor.runtimeState === "string" && runtimeDescriptor.runtimeState.length > 0
            ? runtimeDescriptor.runtimeState
            : PLUGIN_RUNTIME_STATES.ACTIVE;
        let ready = typeof runtimeDescriptor.ready === "boolean"
            ? runtimeDescriptor.ready
            : state === PLUGIN_RUNTIME_STATES.ACTIVE;

        return {
            provider: {
                pluginId: runtimeDescriptor.pluginId || definition.pluginId,
                instanceId: runtimeDescriptor.instanceId || null,
                state: state,
                visual: resolveVisual(definition, runtimeDescriptor)
            },
            ready: ready,
            deferred: state === PLUGIN_RUNTIME_STATES.DEFERRED
        };
    }

    createProviderEntryFromDefinition(definition) {
        let deferredRecord = this.resolveDeferredRecord(definition);
        let instanceId = deferredRecord != null && typeof deferredRecord.instanceId === "string"
            ? deferredRecord.instanceId
            : resolvePluginDefinitionInstanceId(definition);
        let state = resolveStateFromDeferredRecord(definition, deferredRecord);

        return {
            provider: {
                pluginId: definition.pluginId,
                instanceId: instanceId,
                state: state,
                visual: resolveVisual(definition, null)
            },
            ready: state === PLUGIN_RUNTIME_STATES.ACTIVE,
            deferred: state === PLUGIN_RUNTIME_STATES.DEFERRED
        };
    }

    resolveDeferredRecord(definition) {
        if (definition == null || this.deferredRuntime == null) {
            return null;
        }

        let instanceId = resolvePluginDefinitionInstanceId(definition);
        if (instanceId != null && typeof this.deferredRuntime.getByInstanceId === "function") {
            return this.deferredRuntime.getByInstanceId(instanceId);
        }

        return typeof this.deferredRuntime.getByPluginId === "function"
            ? this.deferredRuntime.getByPluginId(definition.pluginId)
            : null;
    }

    applyFilters(descriptors, options) {
        let result = Array.isArray(descriptors) ? descriptors.slice() : [];

        if (options.scope != null) {
            result = result.filter((descriptor) => descriptor.capability.scope === options.scope);
        }

        if (options.room != null) {
            result = result.filter((descriptor) => descriptor.capability.room === options.room);
        }

        if (options.requireReady === true) {
            result = result.filter((descriptor) => descriptor.ready === true);
        }

        if (options.allowDeferred !== true) {
            result = result.filter((descriptor) => descriptor.deferred !== true);
        }

        if (options.preferPluginId != null) {
            let preferred = result.filter((descriptor) => descriptor.provider.pluginId === options.preferPluginId);
            if (preferred.length > 0) {
                result = preferred;
            }
        }

        if (options.preferInstanceId != null) {
            let preferred = result.filter((descriptor) => descriptor.provider.instanceId === options.preferInstanceId);
            if (preferred.length > 0) {
                result = preferred;
            }
        }

        return result;
    }

    createResolution(descriptor) {
        let instance = this.resolveInstance(descriptor.provider);
        if (instance == null || typeof instance.getCapabilityApi !== "function") {
            return null;
        }

        let api = instance.getCapabilityApi(descriptor.capability.name);
        if (api == null) {
            return null;
        }

        return {
            capability: cloneValue(descriptor.capability),
            provider: cloneValue(descriptor.provider),
            ready: descriptor.ready === true,
            deferred: descriptor.deferred === true,
            api: api
        };
    }

    resolveInstance(provider = null) {
        return provider != null && this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolve === "function"
            ? this.pluginInstanceResolver.resolve(provider)
            : null;
    }

    resolvePluginId(plugin) {
        return this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolvePluginId === "function"
            ? this.pluginInstanceResolver.resolvePluginId(plugin)
            : null;
    }

    resolveInstanceId(plugin) {
        let registry = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.getPluginInstanceRegistry === "function"
            ? this.pluginInstanceResolver.getPluginInstanceRegistry()
            : null;
        return registry != null && typeof registry.resolveInstanceId === "function"
            ? registry.resolveInstanceId(plugin)
            : null;
    }

    createDefinitionKey(definition) {
        if (definition == null) {
            return null;
        }

        let instanceId = resolvePluginDefinitionInstanceId(definition);
        if (instanceId != null) {
            return "instance:" + instanceId;
        }

        return typeof definition.pluginId === "string" && definition.pluginId.length > 0
            ? "plugin:" + definition.pluginId
            : null;
    }
}
