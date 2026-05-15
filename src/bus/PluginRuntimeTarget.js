import {resolvePluginInstanceId} from "./PluginInstanceIdentity";
import {resolvePluginId} from "./PluginIdentity";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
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
    if (typeof value === "string") {
        let pluginId = resolveString(value);
        return pluginId != null
            ? {
                pluginId: pluginId,
                instanceId: null
            }
            : null;
    }

    let target = value != null && typeof value === "object" && value.target != null
        ? value.target
        : value;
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
