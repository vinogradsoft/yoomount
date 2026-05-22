function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function resolvePluginId(plugin = null) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getPluginId === "function") {
        let pluginId = resolveString(plugin.getPluginId());
        if (pluginId != null) {
            return pluginId;
        }
    }

    if (typeof plugin.getRuntimePluginId === "function") {
        let pluginId = resolveString(plugin.getRuntimePluginId());
        if (pluginId != null) {
            return pluginId;
        }
    }

    if (typeof plugin.pluginId === "string") {
        let pluginId = resolveString(plugin.pluginId);
        if (pluginId != null) {
            return pluginId;
        }
    }

    if (typeof plugin.getName === "function") {
        return resolveString(plugin.getName());
    }

    return null;
}

export function resolvePluginInstanceId(plugin = null) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getInstanceId === "function") {
        let instanceId = resolveString(plugin.getInstanceId());
        if (instanceId != null) {
            return instanceId;
        }
    }

    if (typeof plugin.getInstanceName === "function") {
        let instanceId = resolveString(plugin.getInstanceName());
        if (instanceId != null) {
            return instanceId;
        }
    }

    if (typeof plugin.getRuntimeInstanceName === "function") {
        let instanceId = resolveString(plugin.getRuntimeInstanceName());
        if (instanceId != null) {
            return instanceId;
        }
    }

    if (typeof plugin.instanceId === "string") {
        return resolveString(plugin.instanceId);
    }

    if (typeof plugin.instanceName === "string") {
        return resolveString(plugin.instanceName);
    }

    return null;
}
