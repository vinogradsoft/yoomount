function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveBoolean(value) {
    return typeof value === "boolean" ? value : null;
}

function resolveBody(input = null) {
    return input != null && input.body != null && typeof input.body === "object"
        ? input.body
        : null;
}

function resolveMeta(input = null) {
    return input != null && input.meta != null && typeof input.meta === "object"
        ? input.meta
        : null;
}

function resolveProperty(input = null, propertyName = "") {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let direct = resolveString(input[propertyName]);
    if (direct != null) {
        return direct;
    }

    let body = resolveBody(input);
    let bodyValue = body != null ? resolveString(body[propertyName]) : null;
    if (bodyValue != null) {
        return bodyValue;
    }

    let meta = resolveMeta(input);
    return meta != null ? resolveString(meta[propertyName]) : null;
}

function resolveBooleanProperty(input = null, propertyName = "") {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let direct = resolveBoolean(input[propertyName]);
    if (direct != null) {
        return direct;
    }

    let body = resolveBody(input);
    let bodyValue = body != null ? resolveBoolean(body[propertyName]) : null;
    if (bodyValue != null) {
        return bodyValue;
    }

    let meta = resolveMeta(input);
    return meta != null ? resolveBoolean(meta[propertyName]) : null;
}

export function resolveBusMessageName(input = null) {
    return resolveProperty(input, "name");
}

export function resolveBusMessageFamily(input = null) {
    return resolveProperty(input, "family");
}

export function resolveBusMessageRoom(input = null) {
    return resolveProperty(input, "room");
}

export function createBusMessageDescriptor(input = null) {
    return {
        name: resolveBusMessageName(input),
        family: resolveBusMessageFamily(input),
        room: resolveBusMessageRoom(input),
        semantic: resolveProperty(input, "semantic"),
        transient: resolveBooleanProperty(input, "transient")
    };
}
