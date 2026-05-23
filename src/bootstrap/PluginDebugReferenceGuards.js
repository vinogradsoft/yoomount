import {normalizePluginRuntimeTarget} from "../bus/PluginRuntimeTarget";

function resolveArray(value) {
    return Array.isArray(value) ? value : [];
}

export function resolvePluginDebugReferenceTarget(ref = null) {
    if (ref != null && typeof ref === "object" && typeof ref.getName === "function") {
        return null;
    }

    return normalizePluginRuntimeTarget(ref);
}

export function isPluginOnlyDebugReference(ref = null) {
    let target = resolvePluginDebugReferenceTarget(ref);
    return target != null && target.pluginId != null && target.instanceId == null;
}

export function hasMultiplePluginDefinitions(api, ref = null) {
    if (!isPluginOnlyDebugReference(ref)) {
        return false;
    }

    let target = resolvePluginDebugReferenceTarget(ref);
    let registry = api.getPluginDefinitionRegistry();
    return registry != null
        && typeof registry.getDefinitionsByPluginId === "function"
        && resolveArray(registry.getDefinitionsByPluginId(target.pluginId)).length > 1;
}

export function hasMultiplePluginAssemblyEntries(api, ref = null) {
    if (!isPluginOnlyDebugReference(ref)) {
        return false;
    }

    let target = resolvePluginDebugReferenceTarget(ref);
    let registry = api.getPluginAssemblyRegistry();
    return registry != null
        && typeof registry.getEntriesByPluginId === "function"
        && resolveArray(registry.getEntriesByPluginId(target.pluginId)).length > 1;
}

export function hasMultipleLivePluginInstances(api, ref = null) {
    if (!isPluginOnlyDebugReference(ref)) {
        return false;
    }

    let target = resolvePluginDebugReferenceTarget(ref);
    let resolver = api.getPluginInstanceResolver();
    if (resolver != null && typeof resolver.resolveAllByPluginId === "function") {
        if (resolveArray(resolver.resolveAllByPluginId(target.pluginId)).length > 1) {
            return true;
        }
    }

    let registry = api.getPluginInstanceRegistry();
    if (registry != null && typeof registry.getInstancesByPluginId === "function") {
        if (resolveArray(registry.getInstancesByPluginId(target.pluginId)).length > 1) {
            return true;
        }
    }

    return typeof api.listPluginInstances === "function"
        && resolveArray(api.listPluginInstances(target.pluginId)).length > 1;
}

export function hasMultipleDeferredPluginRecords(api, ref = null) {
    if (!isPluginOnlyDebugReference(ref)) {
        return false;
    }

    let target = resolvePluginDebugReferenceTarget(ref);
    let bus = api.getBus();
    let inspector = bus != null && typeof bus.getDeferredEndpointInspector === "function"
        ? bus.getDeferredEndpointInspector()
        : null;
    return inspector != null
        && typeof inspector.listByPluginId === "function"
        && resolveArray(inspector.listByPluginId(target.pluginId)).length > 1;
}

export function isAmbiguousPluginReference(api, ref = null) {
    if (!isPluginOnlyDebugReference(ref)) {
        return false;
    }

    let target = resolvePluginDebugReferenceTarget(ref);
    let resolver = api.getPluginReferenceResolver();
    if (resolver != null
        && typeof resolver.hasAmbiguousPluginOnlyReference === "function"
        && resolver.hasAmbiguousPluginOnlyReference(target)) {
        return true;
    }

    return hasMultiplePluginDefinitions(api, target)
        || hasMultiplePluginAssemblyEntries(api, target)
        || hasMultipleLivePluginInstances(api, target)
        || hasMultipleDeferredPluginRecords(api, target);
}
