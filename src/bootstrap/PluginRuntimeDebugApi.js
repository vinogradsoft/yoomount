import {createPluginRuntimeDescriptor} from "../bus/PluginRuntimeDescriptor";
import {resolvePluginId} from "../bus/PluginIdentity";
import {resolvePluginDefinitionDescriptor} from "../bus/PluginDefinitionDescriptor";
import {resolvePluginInstanceId} from "../bus/PluginInstanceIdentity";

function resolveRuntime(getRuntime = null) {
    if (typeof getRuntime !== "function") {
        return null;
    }

    let runtime = getRuntime();
    return runtime != null && typeof runtime === "object" ? runtime : null;
}

function resolveBus(getRuntime = null) {
    let runtime = resolveRuntime(getRuntime);
    return runtime != null && runtime.bus != null ? runtime.bus : null;
}

function resolvePluginReferenceResolver(getRuntime = null) {
    let bus = resolveBus(getRuntime);
    return bus != null && typeof bus.getPluginReferenceResolver === "function"
        ? bus.getPluginReferenceResolver()
        : null;
}

function resolvePluginInstanceResolver(getRuntime = null) {
    let bus = resolveBus(getRuntime);
    return bus != null && typeof bus.getPluginInstanceResolver === "function"
        ? bus.getPluginInstanceResolver()
        : null;
}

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

function createRequirementDiagnostic(requirement = null, providers = [], {
    resolverAvailable = true
} = {}) {
    let status = "missing";
    if (resolverAvailable !== true) {
        status = "unknown";
    } else if (providers.length > 1) {
        status = "ambiguous";
    } else if (providers.length === 1) {
        status = providers[0].ready === true
            ? "ready"
            : providers[0].deferred === true
                ? "deferred"
                : "not-ready";
    }

    return {
        requirement: cloneValue(requirement),
        status: status,
        providers: cloneValue(providers)
    };
}

export function createPluginRuntimeDebugApi(getRuntime = null) {
    function describePlugin(plugin, runtimeCoordinator = null) {
        let definitionRegistry = api.getPluginDefinitionRegistry();
        let pluginId = resolvePluginId(plugin);
        let instanceId = resolvePluginInstanceId(plugin);
        let instanceDefinition = resolvePluginDefinitionDescriptor(plugin);
        let definition = instanceDefinition != null
            ? instanceDefinition
            : (pluginId != null || instanceId != null)
            && definitionRegistry != null
            && typeof definitionRegistry.getDefinition === "function"
                ? definitionRegistry.getDefinition(instanceId != null
                    ? {
                        pluginId: pluginId,
                        instanceId: instanceId
                    }
                    : pluginId)
                : null;
        return createPluginRuntimeDescriptor(plugin, {
            definition: definition,
            acceptingMessages: runtimeCoordinator != null && typeof runtimeCoordinator.isAcceptingMessages === "function"
                ? runtimeCoordinator.isAcceptingMessages(plugin)
                : null,
            subscriptionsEnabled: runtimeCoordinator != null && typeof runtimeCoordinator.areSubscriptionsEnabled === "function"
                ? runtimeCoordinator.areSubscriptionsEnabled(plugin)
                : null
        });
    }

    let api = {
        getRuntime() {
            return resolveRuntime(getRuntime);
        },
        getBus() {
            return resolveBus(getRuntime);
        },
        getPluginDefinitionRegistry() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getPluginDefinitionRegistry === "function"
                ? bus.getPluginDefinitionRegistry()
                : null;
        },
        getPluginAssemblyRegistry() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getPluginAssemblyRegistry === "function"
                ? bus.getPluginAssemblyRegistry()
                : null;
        },
        getPluginInstanceRegistry() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getPluginInstanceRegistry === "function"
                ? bus.getPluginInstanceRegistry()
                : null;
        },
        getPluginInstanceResolver() {
            return resolvePluginInstanceResolver(getRuntime);
        },
        getCapabilityResolver() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getCapabilityResolver === "function"
                ? bus.getCapabilityResolver()
                : null;
        },
        getPluginReferenceResolver() {
            return resolvePluginReferenceResolver(getRuntime);
        },
        getPluginRegistry() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getPluginRegistry === "function"
                ? bus.getPluginRegistry()
                : null;
        },
        getPluginLoader() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getPluginLoader === "function"
                ? bus.getPluginLoader()
                : null;
        },
        getRuntimeCoordinator() {
            let bus = resolveBus(getRuntime);
            return bus != null && typeof bus.getPluginRuntimeCoordinator === "function"
                ? bus.getPluginRuntimeCoordinator()
                : null;
        },
        getPluginDefinition(ref) {
            let registry = this.getPluginDefinitionRegistry();
            return registry != null && typeof registry.getDefinition === "function"
                ? registry.getDefinition(ref)
                : null;
        },
        getPluginAssembly(ref) {
            let registry = this.getPluginAssemblyRegistry();
            return registry != null && typeof registry.getEntry === "function"
                ? registry.getEntry(ref)
                : null;
        },
        describePluginReference(ref) {
            let resolver = this.getPluginReferenceResolver();
            return resolver != null && typeof resolver.describe === "function"
                ? resolver.describe(ref)
                : null;
        },
        resolvePluginInstance(ref) {
            let resolver = this.getPluginInstanceResolver();
            return resolver != null && typeof resolver.resolve === "function"
                ? resolver.resolve(ref)
                : null;
        },
        describePlugin(ref) {
            let plugin = this.resolvePluginInstance(ref);
            return describePlugin(plugin, this.getRuntimeCoordinator());
        },
        describeRequirement(requirement, options = {}) {
            let resolver = this.getCapabilityResolver();
            if (resolver == null || typeof resolver.describe !== "function") {
                return createRequirementDiagnostic(requirement, [], {
                    resolverAvailable: false
                });
            }

            let providers = resolver.describe(requirement, {
                requireReady: false,
                allowDeferred: true,
                ...options
            });
            return createRequirementDiagnostic(requirement, Array.isArray(providers) ? providers : []);
        },
        describePluginRequirements(ref, options = {}) {
            let descriptor = this.describePlugin(ref);
            if (descriptor == null) {
                return null;
            }

            let requirements = descriptor.requirements != null && typeof descriptor.requirements === "object"
                ? descriptor.requirements
                : {};
            let required = Array.isArray(requirements.required) ? requirements.required : [];
            let optional = Array.isArray(requirements.optional) ? requirements.optional : [];

            return {
                pluginId: descriptor.pluginId,
                instanceId: descriptor.instanceId,
                required: required.map((requirement) => this.describeRequirement(requirement, options)),
                optional: optional.map((requirement) => this.describeRequirement(requirement, options))
            };
        },
        listPluginInstances(pluginId = null) {
            let registry = this.getPluginInstanceRegistry();
            let plugins = registry != null && typeof registry.getInstances === "function"
                ? registry.getInstances()
                : [];
            if (typeof pluginId !== "string" || pluginId.length < 1) {
                return plugins;
            }

            return plugins.filter((plugin) => resolvePluginId(plugin) === pluginId);
        },
        describePluginInstances(pluginId = null) {
            let runtimeCoordinator = this.getRuntimeCoordinator();
            return this.listPluginInstances(pluginId).map((plugin) => describePlugin(plugin, runtimeCoordinator)).filter(Boolean);
        },
        listPlugins() {
            return this.describePluginInstances();
        }
    };

    return api;
}

export function syncPluginRuntimeDebugApi(target = globalThis, getRuntime = null) {
    if (typeof target === "undefined" || target == null) {
        return null;
    }

    let root = target.__CH_BOOTSTRAP_DEBUG__;
    if (root == null || typeof root !== "object") {
        return null;
    }

    let bus = resolveBus(getRuntime);
    if (bus == null) {
        delete root.plugins;
        return null;
    }

    let api = createPluginRuntimeDebugApi(getRuntime);
    root.plugins = api;
    return api;
}
