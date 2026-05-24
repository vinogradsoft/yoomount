function resolveHandlerBucket(handlers = null, key = "") {
    if (handlers == null || typeof handlers !== "object") {
        return {};
    }

    let bucket = handlers[key];
    return bucket != null && typeof bucket === "object"
        ? bucket
        : {};
}

function resolvePluginName(plugin = null) {
    if (plugin != null && typeof plugin.getName === "function") {
        let name = plugin.getName();
        if (typeof name === "string" && name.length > 0) {
            return name;
        }
    }

    return plugin != null
        && plugin.constructor != null
        && typeof plugin.constructor.name === "string"
        && plugin.constructor.name.length > 0
        ? plugin.constructor.name
        : "Plugin";
}

export function resolveTransportHandlers(plugin = null) {
    if (plugin == null || typeof plugin.getTransportHandlers !== "function") {
        return {
            accept: {},
            subscribe: {}
        };
    }

    let handlers = plugin.getTransportHandlers();
    return {
        accept: resolveHandlerBucket(handlers, "accept"),
        subscribe: resolveHandlerBucket(handlers, "subscribe")
    };
}

export function resolveAcceptedTransportHandlers(plugin = null) {
    return resolveTransportHandlers(plugin).accept;
}

export function resolveSubscribedTransportHandlers(plugin = null) {
    return resolveTransportHandlers(plugin).subscribe;
}

export function hasTransportHandler(plugin = null, section = "", messageName = "") {
    let handlers = resolveTransportHandlers(plugin);
    let bucket = resolveHandlerBucket(handlers, section);
    return typeof bucket[messageName] === "function";
}

export function assertTransportHandler(plugin = null, section = "", messageName = "") {
    if (hasTransportHandler(plugin, section, messageName)) {
        return true;
    }

    throw new Error(
        'Plugin "' + resolvePluginName(plugin) + '" declares ' + section +
        ' message "' + messageName + '" but getTransportHandlers().' + section +
        '["' + messageName + '"] is missing'
    );
}

export function assertAcceptedTransportHandler(plugin = null, messageName = "") {
    return assertTransportHandler(plugin, "accept", messageName);
}

export function assertSubscribedTransportHandler(plugin = null, messageName = "") {
    return assertTransportHandler(plugin, "subscribe", messageName);
}
