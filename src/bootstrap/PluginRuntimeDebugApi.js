import {createPluginRuntimeDescriptor} from "../bus/PluginRuntimeDescriptor";
import {
    describeCapabilityRequirement,
    describeCapabilityRequirements
} from "../bus/CapabilityRequirementDiagnostics";
import {resolvePluginId} from "../bus/PluginIdentity";
import {resolvePluginDefinitionDescriptor} from "../bus/PluginDefinitionDescriptor";
import {resolvePluginInstanceId} from "../bus/PluginInstanceIdentity";
import {normalizePluginRuntimeTarget} from "../bus/PluginRuntimeTarget";
import {
    hasMultiplePluginAssemblyEntries,
    hasMultiplePluginDefinitions,
    isAmbiguousPluginReference
} from "./PluginDebugReferenceGuards";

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

function resolveReferenceTarget(ref = null) {
    if (ref != null && typeof ref === "object" && typeof ref.getName === "function") {
        return null;
    }

    return normalizePluginRuntimeTarget(ref);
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
            if (hasMultiplePluginDefinitions(this, ref)) {
                return null;
            }

            return registry != null && typeof registry.getDefinition === "function"
                ? registry.getDefinition(ref)
                : null;
        },
        getPluginAssembly(ref) {
            let registry = this.getPluginAssemblyRegistry();
            if (hasMultiplePluginAssemblyEntries(this, ref)) {
                return null;
            }

            return registry != null && typeof registry.getEntry === "function"
                ? registry.getEntry(ref)
                : null;
        },
        describePluginReference(ref) {
            let resolver = this.getPluginReferenceResolver();
            if (isAmbiguousPluginReference(this, ref)) {
                return null;
            }

            return resolver != null && typeof resolver.describe === "function"
                ? resolver.describe(ref)
                : null;
        },
        resolvePluginInstance(ref) {
            let resolver = this.getPluginInstanceResolver();
            let target = resolveReferenceTarget(ref);
            if (target != null
                && target.pluginId != null
                && target.instanceId == null
                && this.listPluginInstances(target.pluginId).length > 1) {
                return null;
            }

            return resolver != null && typeof resolver.resolve === "function"
                ? resolver.resolve(ref)
                : null;
        },
        describePlugin(ref) {
            let plugin = this.resolvePluginInstance(ref);
            return describePlugin(plugin, this.getRuntimeCoordinator());
        },
        describeRequirement(requirement, options = {}) {
            return describeCapabilityRequirement(requirement, this.getCapabilityResolver(), options);
        },
        describePluginRequirements(ref, options = {}) {
            let descriptor = this.describePlugin(ref);
            if (descriptor == null) {
                return null;
            }

            let diagnostics = describeCapabilityRequirements(descriptor.requirements, this.getCapabilityResolver(), options);

            return {
                pluginId: descriptor.pluginId,
                instanceId: descriptor.instanceId,
                required: diagnostics.required,
                optional: diagnostics.optional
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
