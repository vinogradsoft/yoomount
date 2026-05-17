import {
    createPluginRuntimeTargetKey,
    normalizePluginRuntimeTarget
} from "../bus/PluginRuntimeTarget";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeHostedPluginRef(ref = null) {
    let target = normalizePluginRuntimeTarget(ref);
    if (target == null) {
        return null;
    }

    return {
        pluginId: target.pluginId,
        instanceId: target.instanceId
    };
}

export function assertHostedPluginRefIdentityConsistent(ref = null, message = "Hosted plugin target identity fields must agree") {
    if (ref == null || typeof ref !== "object" || ref.target == null || typeof ref.target !== "object") {
        return true;
    }

    let target = normalizeHostedPluginRef(ref.target);
    if (target == null) {
        return true;
    }

    let pluginId = resolveString(ref.pluginId);
    if (pluginId != null && target.pluginId != null && pluginId !== target.pluginId) {
        throw new Error(message);
    }

    let instanceId = resolveString(ref.instanceId) || resolveString(ref.instanceName);
    if (instanceId != null && target.instanceId != null && instanceId !== target.instanceId) {
        throw new Error(message);
    }

    return true;
}

export function createHostedPluginRefKey(ref = null) {
    return createPluginRuntimeTargetKey(ref);
}

export function resolveHostedPluginLabel(ref = null) {
    let target = normalizeHostedPluginRef(ref);
    if (target == null) {
        return "";
    }

    return target.pluginId || target.instanceId || "";
}

export function isSameHostedPluginRef(left = null, right = null) {
    let leftTarget = normalizeHostedPluginRef(left);
    let rightTarget = normalizeHostedPluginRef(right);
    if (leftTarget == null || rightTarget == null) {
        return false;
    }

    if (leftTarget.instanceId != null && rightTarget.instanceId != null) {
        return leftTarget.instanceId === rightTarget.instanceId;
    }

    return leftTarget.pluginId != null
        && rightTarget.pluginId != null
        && leftTarget.pluginId === rightTarget.pluginId;
}
