export const TRANSPORT_MESSAGE_SCOPES = Object.freeze({
    EXACT: "exact",
    BRANCH: "branch",
    GLOBAL: "global"
});

function cloneDescriptorValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneDescriptorValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneDescriptorValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function isRoomMatchRuleSyntax(room = null) {
    let value = resolveString(room);
    if (value == null) {
        return false;
    }

    return value.startsWith("=")
        || value.startsWith("exact:")
        || value.startsWith("branch:")
        || value.endsWith("/**")
        || value.endsWith("/*")
        || value.endsWith(".**")
        || value.endsWith(".*");
}

function assertPlainTransportRoom(room = null, path = "descriptor") {
    if (!isRoomMatchRuleSyntax(room)) {
        return;
    }

    throw new Error(
        "Transport message " + path + ".room must be a plain room path; " +
        "room match rules belong to replay filters/remap policy. Use scope \"branch\" for branch subscriptions."
    );
}

function resolveInputDescriptor(input = null, messageName = null) {
    if (Array.isArray(input)) {
        return {};
    }

    if (input == null || typeof input !== "object") {
        return {};
    }

    let descriptor = input[messageName];
    return descriptor != null && typeof descriptor === "object"
        ? cloneDescriptorValue(descriptor)
        : {};
}

function resolveMessageNames(input = null) {
    if (Array.isArray(input)) {
        let normalized = [];
        for (let i = 0; i < input.length; i++) {
            let name = resolveString(input[i]);
            if (name != null && normalized.indexOf(name) === -1) {
                normalized.push(name);
            }
        }
        return normalized;
    }

    if (input == null || typeof input !== "object") {
        return [];
    }

    let normalized = [];
    for (let messageName of Object.getOwnPropertyNames(input)) {
        let name = resolveString(messageName);
        if (name != null && normalized.indexOf(name) === -1) {
            normalized.push(name);
        }
    }
    return normalized;
}

export function resolveTransportMessageRoom(descriptor = null) {
    return descriptor != null && typeof descriptor === "object"
        ? resolveString(descriptor.room)
        : null;
}

export function resolveTransportMessageFamily(descriptor = null) {
    return descriptor != null && typeof descriptor === "object"
        ? resolveString(descriptor.family)
        : null;
}

function resolveTransportScopeValue(value = null) {
    let scope = resolveString(value);
    if (scope === TRANSPORT_MESSAGE_SCOPES.EXACT
        || scope === TRANSPORT_MESSAGE_SCOPES.BRANCH
        || scope === TRANSPORT_MESSAGE_SCOPES.GLOBAL) {
        return scope;
    }

    return null;
}

export function resolveTransportMessageScope(descriptor = null) {
    return descriptor != null && typeof descriptor === "object"
        ? resolveTransportScopeValue(descriptor.scope)
        : null;
}

export function normalizeTransportMessageDescriptors(input = null, {
    applyDescriptor = null,
    defaultScope = null
} = {}) {
    let normalized = {};
    let messageNames = resolveMessageNames(input);
    let resolvedDefaultScope = resolveTransportScopeValue(defaultScope);

    for (let i = 0; i < messageNames.length; i++) {
        let messageName = messageNames[i];
        let descriptor = resolveInputDescriptor(input, messageName);
        let nextDescriptor = typeof applyDescriptor === "function"
            ? applyDescriptor(descriptor, messageName)
            : descriptor;
        let family = resolveTransportMessageFamily(nextDescriptor);
        let room = resolveTransportMessageRoom(nextDescriptor);
        let scope = resolveTransportMessageScope(nextDescriptor) || resolvedDefaultScope;
        assertPlainTransportRoom(room, messageName);

        normalized[messageName] = {
            ...nextDescriptor
        };

        if (family == null) {
            delete normalized[messageName].family;
        } else {
            normalized[messageName].family = family;
        }

        if (scope == null) {
            delete normalized[messageName].scope;
        } else {
            normalized[messageName].scope = scope;
        }

        if (scope === TRANSPORT_MESSAGE_SCOPES.GLOBAL || room == null) {
            delete normalized[messageName].room;
            continue;
        }

        normalized[messageName].room = room;
    }

    return normalized;
}

export function resolveTransportMessageNames(input = null) {
    return resolveMessageNames(input);
}
