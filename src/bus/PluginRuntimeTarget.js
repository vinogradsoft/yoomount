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

export function assertPluginRuntimeTargetIdentityConsistent(value = null, message = "Plugin runtime target identity fields must agree") {
    if (value == null || typeof value !== "object" || value.target == null || typeof value.target !== "object") {
        return true;
    }

    let target = normalizeTargetObject(value.target);
    if (target == null) {
        return true;
    }

    let pluginId = resolveString(value.pluginId);
    if (pluginId != null && target.pluginId != null && pluginId !== target.pluginId) {
        throw new Error(message);
    }

    let instanceId = resolveString(value.instanceId) || resolveString(value.instanceName);
    if (instanceId != null && target.instanceId != null && instanceId !== target.instanceId) {
        throw new Error(message);
    }

    return true;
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

    assertPluginRuntimeTargetIdentityConsistent(value);

    let target = value != null && typeof value === "object" && value.target != null
        ? value.target
        : value;

    return normalizeTargetObject(target);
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
