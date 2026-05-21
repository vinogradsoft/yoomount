import {assertPluginRuntimeTargetIdentityConsistent} from "./PluginRuntimeTarget";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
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

function resolveMeta(input = null) {
    return input != null && typeof input === "object" && input.meta != null
        ? input.meta
        : input;
}

function hasTopLevelProvisioningIdentity(meta = null) {
    return meta != null
        && typeof meta === "object"
        && (Object.prototype.hasOwnProperty.call(meta, "pluginId")
            || Object.prototype.hasOwnProperty.call(meta, "instanceId")
            || Object.prototype.hasOwnProperty.call(meta, "instanceName"));
}

export function assertProvisioningTargetIdentityConsistent(
    input = null,
    splitIdentityMessage = "Provisioning target identity fields must agree",
    topLevelIdentityMessage = "Provisioning identity must be declared in target"
) {
    let meta = resolveMeta(input);
    assertPluginRuntimeTargetIdentityConsistent(meta, splitIdentityMessage);
    if (hasTopLevelProvisioningIdentity(meta)) {
        throw new Error(topLevelIdentityMessage);
    }
    return true;
}

export function resolveProvisioningPluginId(input = null) {
    let meta = resolveMeta(input);
    if (meta == null || typeof meta !== "object") {
        return null;
    }

    assertProvisioningTargetIdentityConsistent(meta);

    let target = meta.target != null && typeof meta.target === "object"
        ? meta.target
        : null;

    return resolveString(target != null ? target.pluginId : null);
}

export function resolveProvisioningInstanceId(input = null) {
    let meta = resolveMeta(input);
    if (meta == null || typeof meta !== "object") {
        return null;
    }

    assertProvisioningTargetIdentityConsistent(meta);

    let target = meta.target != null && typeof meta.target === "object"
        ? meta.target
        : null;

    return resolveString(target != null ? target.instanceId : null);
}

export function createProvisioningTarget(input = null) {
    let pluginId = resolveProvisioningPluginId(input);
    let instanceId = resolveProvisioningInstanceId(input);
    if (pluginId == null && instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

export function createProvisioningTargetKey(input = null) {
    let target = createProvisioningTarget(input);
    if (target == null) {
        return null;
    }

    if (target.instanceId != null) {
        return "instance:" + target.instanceId;
    }

    return target.pluginId != null ? "plugin:" + target.pluginId : null;
}

export function normalizeProvisioningMeta(input = null) {
    let meta = resolveMeta(input);
    if (meta == null || typeof meta !== "object") {
        return meta;
    }

    let normalized = cloneValue(meta);
    let target = createProvisioningTarget(normalized);
    delete normalized.pluginId;
    delete normalized.instanceId;
    delete normalized.instanceName;
    if (target == null) {
        return normalized;
    }

    let currentTarget = normalized.target != null && typeof normalized.target === "object"
        ? cloneValue(normalized.target)
        : {};
    normalized.target = {
        ...currentTarget,
        pluginId: target.pluginId,
        instanceId: target.instanceId
    };
    return normalized;
}
