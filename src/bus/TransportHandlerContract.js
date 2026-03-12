function resolveHandlerBucket(handlers = null, key = "") {
    if (handlers == null || typeof handlers !== "object") {
        return {};
    }

    let bucket = handlers[key];
    return bucket != null && typeof bucket === "object"
        ? bucket
        : {};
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
