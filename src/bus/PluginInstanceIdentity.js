const PLUGIN_INSTANCE_ID = Symbol("plugin-instance-id");

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function resolvePluginInstanceId(plugin = null) {
    if (plugin == null || (typeof plugin !== "object" && typeof plugin !== "function")) {
        return null;
    }

    let assigned = resolveString(plugin[PLUGIN_INSTANCE_ID]);
    if (assigned != null) {
        return assigned;
    }

    if (typeof plugin.getInstanceId === "function") {
        return resolveString(plugin.getInstanceId());
    }

    return null;
}

export function assignPluginInstanceId(plugin = null, instanceId = null) {
    let resolvedInstanceId = resolveString(instanceId);
    if (plugin == null
        || (typeof plugin !== "object" && typeof plugin !== "function")
        || resolvedInstanceId == null) {
        return null;
    }

    Object.defineProperty(plugin, PLUGIN_INSTANCE_ID, {
        configurable: true,
        enumerable: false,
        writable: true,
        value: resolvedInstanceId
    });

    Object.defineProperty(plugin, "getInstanceId", {
        configurable: true,
        enumerable: false,
        writable: true,
        value() {
            return this[PLUGIN_INSTANCE_ID] || null;
        }
    });

    return resolvedInstanceId;
}
