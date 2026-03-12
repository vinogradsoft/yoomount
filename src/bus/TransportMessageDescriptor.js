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

export function normalizeTransportMessageDescriptors(input = null, {
    applyDescriptor = null
} = {}) {
    let normalized = {};
    let messageNames = resolveMessageNames(input);

    for (let i = 0; i < messageNames.length; i++) {
        let messageName = messageNames[i];
        let descriptor = resolveInputDescriptor(input, messageName);
        let nextDescriptor = typeof applyDescriptor === "function"
            ? applyDescriptor(descriptor, messageName)
            : descriptor;
        let family = resolveTransportMessageFamily(nextDescriptor);
        let room = resolveTransportMessageRoom(nextDescriptor);

        normalized[messageName] = {
            ...nextDescriptor
        };

        if (family == null) {
            delete normalized[messageName].family;
        } else {
            normalized[messageName].family = family;
        }

        if (room == null) {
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
