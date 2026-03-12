import {resolveDeclaredCapabilities} from "./PluginCapabilityDescriptor";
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
        return this.applyFilters(this.collectDescriptors(capabilityName), normalizeOptions(options));
    }

    has(capabilityName, options = {}) {
        return this.describe(capabilityName, options).length > 0;
    }

    resolve(capabilityName, options = {}) {
        let normalizedOptions = normalizeOptions(options);
        let descriptors = this.applyFilters(this.collectDescriptors(capabilityName), normalizedOptions);

        if (descriptors.length === 0) {
            return null;
        }

        if (descriptors.length > 1) {
            throw createCapabilityError("CAPABILITY_AMBIGUOUS", capabilityName, descriptors);
        }

        return this.createResolution(descriptors[0]);
    }

    resolveAll(capabilityName, options = {}) {
        let descriptors = this.applyFilters(this.collectDescriptors(capabilityName), normalizeOptions(options));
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
        let normalizedOptions = normalizeOptions(options);
        let descriptors = this.collectDescriptors(capabilityName);
        if (descriptors.length === 0) {
            throw createCapabilityError("CAPABILITY_NOT_FOUND", capabilityName);
        }

        let filtered = this.applyFilters(descriptors, normalizedOptions);
        if (filtered.length === 0) {
            throw createCapabilityError("CAPABILITY_NOT_READY", capabilityName, descriptors);
        }

        if (filtered.length > 1) {
            throw createCapabilityError("CAPABILITY_AMBIGUOUS", capabilityName, filtered);
        }

        let resolution = this.createResolution(filtered[0]);
        if (resolution == null) {
            throw createCapabilityError("CAPABILITY_NOT_READY", capabilityName, filtered);
        }

        return resolution;
    }

    collectDescriptors(capabilityName) {
        let name = resolveString(capabilityName);
        if (name == null) {
            return [];
        }

        let definitions = this.pluginDefinitionRegistry != null && typeof this.pluginDefinitionRegistry.getDefinitions === "function"
            ? this.pluginDefinitionRegistry.getDefinitions()
            : [];
        let descriptors = [];

        for (let i = 0; i < definitions.length; i++) {
            let definition = definitions[i];
            let capabilities = resolveDeclaredCapabilities(definition);
            if (capabilities.length === 0) {
                continue;
            }

            let providerEntries = this.collectProviderEntries(definition);
            for (let j = 0; j < capabilities.length; j++) {
                let capability = capabilities[j];
                if (capability.name !== name) {
                    continue;
                }

                for (let k = 0; k < providerEntries.length; k++) {
                    descriptors.push({
                        capability: cloneValue(capability),
                        provider: cloneValue(providerEntries[k].provider),
                        ready: providerEntries[k].ready === true,
                        deferred: providerEntries[k].deferred === true
                    });
                }
            }
        }

        return descriptors;
    }

    collectProviderEntries(definition) {
        let instances = this.pluginInstanceResolver != null && typeof this.pluginInstanceResolver.resolveAllByPluginId === "function"
            ? this.pluginInstanceResolver.resolveAllByPluginId(definition.pluginId)
            : [];

        if (instances.length > 0) {
            return instances.map((instance) => this.createProviderEntryFromInstance(definition, instance));
        }

        return [this.createProviderEntryFromDefinition(definition)];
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
        let deferredRecord = this.deferredRuntime != null && typeof this.deferredRuntime.getByPluginId === "function"
            ? this.deferredRuntime.getByPluginId(definition.pluginId)
            : null;
        let state = resolveStateFromDeferredRecord(definition, deferredRecord);

        return {
            provider: {
                pluginId: definition.pluginId,
                instanceId: deferredRecord != null && typeof deferredRecord.instanceId === "string"
                    ? deferredRecord.instanceId
                    : null,
                state: state,
                visual: resolveVisual(definition, null)
            },
            ready: state === PLUGIN_RUNTIME_STATES.ACTIVE,
            deferred: state === PLUGIN_RUNTIME_STATES.DEFERRED
        };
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
}
