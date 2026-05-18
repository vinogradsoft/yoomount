import {
    assertPluginRuntimeTargetIdentityConsistent,
    createPluginRuntimeTargetKey,
    normalizePluginRuntimeTarget
} from "../bus/PluginRuntimeTarget";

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
    return assertPluginRuntimeTargetIdentityConsistent(ref, message);
}

export function hasHostedPluginTopLevelIdentity(ref = null) {
    return ref != null
        && typeof ref === "object"
        && (Object.prototype.hasOwnProperty.call(ref, "pluginId")
            || Object.prototype.hasOwnProperty.call(ref, "instanceId")
            || Object.prototype.hasOwnProperty.call(ref, "instanceName"));
}

export function assertHostedPluginRefUsesTarget(ref = null, message = "Hosted plugin identity must be declared in target") {
    if (hasHostedPluginTopLevelIdentity(ref)) {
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
