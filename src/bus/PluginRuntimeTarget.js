import {resolvePluginInstanceId} from "./PluginInstanceIdentity";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolvePluginId(plugin = null) {
    if (plugin == null || typeof plugin.getName !== "function") {
        return null;
    }

    return resolveString(plugin.getName());
}

export function createPluginRuntimeTarget(plugin = null) {
    let pluginId = resolvePluginId(plugin);
    let instanceId = resolvePluginInstanceId(plugin);
    if (pluginId == null && instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

export function normalizePluginRuntimeTarget(value = null) {
    let target = value != null && typeof value === "object" && value.target != null
        ? value.target
        : value;
    if (target == null || typeof target !== "object") {
        return null;
    }

    let pluginId = resolveString(target.pluginId);
    let instanceId = resolveString(target.instanceId);
    if (pluginId == null && instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

export function createPluginRuntimeTargetKey(target = null) {
    let normalized = normalizePluginRuntimeTarget(target);
    if (normalized == null) {
        return null;
    }

    if (normalized.instanceId != null) {
        return "instance:" + normalized.instanceId;
    }

    if (normalized.pluginId != null) {
        return "plugin:" + normalized.pluginId;
    }

    return null;
}
