function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function resolveProvisioningPluginId(input = null) {
    if (typeof input === "string") {
        return resolveString(input);
    }

    let meta = input != null && typeof input === "object" && input.meta != null
        ? input.meta
        : input;
    if (meta == null || typeof meta !== "object") {
        return null;
    }

    let target = meta.target != null && typeof meta.target === "object"
        ? meta.target
        : null;

    return resolveString(meta.pluginId)
        || resolveString(target != null ? target.pluginId : null);
}

export function resolveProvisioningInstanceId(input = null) {
    let meta = input != null && typeof input === "object" && input.meta != null
        ? input.meta
        : input;
    if (meta == null || typeof meta !== "object") {
        return null;
    }

    let target = meta.target != null && typeof meta.target === "object"
        ? meta.target
        : null;

    return resolveString(meta.instanceId)
        || resolveString(meta.instanceName)
        || resolveString(target != null ? target.instanceId : null)
        || resolveString(target != null ? target.instanceName : null);
}
