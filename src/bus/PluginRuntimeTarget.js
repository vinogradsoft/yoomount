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

    if (Object.prototype.hasOwnProperty.call(target, "instanceName")) {
        throw new Error("Plugin runtime target instance identity must use instanceId");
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

function hasOwnRuntimeTargetIdentity(value = null) {
    return value != null
        && typeof value === "object"
        && (Object.prototype.hasOwnProperty.call(value, "pluginId")
            || Object.prototype.hasOwnProperty.call(value, "instanceId")
            || Object.prototype.hasOwnProperty.call(value, "instanceName"));
}

export function assertPluginRuntimeTargetIdentityConsistent(value = null, message = "Plugin runtime target identity fields must agree") {
    if (value == null || typeof value !== "object" || value.target == null || typeof value.target !== "object") {
        return true;
    }

    if (hasOwnRuntimeTargetIdentity(value)) {
        throw new Error(message);
    }
    return true;
}

export function assertPluginRuntimeTargetUsesTarget(value = null, message = "Plugin runtime target identity must be declared in target") {
    if (hasOwnRuntimeTargetIdentity(value)) {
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
