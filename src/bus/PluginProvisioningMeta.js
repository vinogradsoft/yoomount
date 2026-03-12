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

    return resolveString(meta.pluginId);
}
