import {createBusMessageDescriptor} from "./BusMessageDescriptor";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function resolveObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value)
        ? value
        : null;
}

function resolveMessageMeta(input = null) {
    let body = input != null && input.body != null && typeof input.body === "object"
        ? input.body
        : null;
    if (body != null && body.meta != null && typeof body.meta === "object" && !Array.isArray(body.meta)) {
        return body.meta;
    }

    return input != null && input.meta != null && typeof input.meta === "object" && !Array.isArray(input.meta)
        ? input.meta
        : null;
}

function normalizeCausalityValue(value) {
    if (typeof value === "string") {
        return value.length > 0 ? value : null;
    }

    if (typeof value === "number" || typeof value === "boolean") {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map((item) => normalizeCausalityValue(item));
    }

    let object = resolveObject(value);
    if (object == null) {
        return null;
    }

    let result = {};
    let keys = Object.getOwnPropertyNames(object).sort();
    for (let i = 0; i < keys.length; i++) {
        let normalized = normalizeCausalityValue(object[keys[i]]);
        if (normalized !== null) {
            result[keys[i]] = normalized;
        }
    }

    return Object.getOwnPropertyNames(result).length > 0 ? result : null;
}

function addValue(target, key, value) {
    if (value !== null) {
        target[key] = value;
    }
}

export function resolveBusMessageCausality(input = null) {
    let meta = resolveMessageMeta(input);
    if (meta == null) {
        return null;
    }

    let causality = {};
    addValue(causality, "messageId", resolveString(meta.messageId));
    addValue(causality, "source", normalizeCausalityValue(meta.source));
    addValue(causality, "target", normalizeCausalityValue(meta.target));
    addValue(causality, "correlationId", resolveString(meta.correlationId));
    addValue(causality, "causationId", resolveString(meta.causationId));

    return Object.getOwnPropertyNames(causality).length > 0 ? causality : null;
}

export function createBusMessageCausalityKey(input = null, descriptor = null) {
    let causality = resolveBusMessageCausality(input);
    if (causality == null) {
        return null;
    }

    let messageDescriptor = descriptor != null && typeof descriptor === "object"
        ? descriptor
        : createBusMessageDescriptor(input);
    return JSON.stringify(normalizeCausalityValue({
        name: resolveString(messageDescriptor.normalizedName) || resolveString(messageDescriptor.name),
        family: resolveString(messageDescriptor.family),
        room: resolveString(messageDescriptor.room),
        causality: causality
    }));
}
