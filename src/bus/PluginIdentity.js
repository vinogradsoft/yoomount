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

export function resolvePluginInstanceName(plugin = null) {
    if (plugin == null || typeof plugin !== "object") {
        return null;
    }

    if (typeof plugin.getInstanceName === "function") {
        let instanceName = resolveString(plugin.getInstanceName());
        if (instanceName != null) {
            return instanceName;
        }
    }

    if (typeof plugin.getRuntimeInstanceName === "function") {
        let instanceName = resolveString(plugin.getRuntimeInstanceName());
        if (instanceName != null) {
            return instanceName;
        }
    }

    if (typeof plugin.instanceName === "string") {
        return resolveString(plugin.instanceName);
    }

    return null;
}
