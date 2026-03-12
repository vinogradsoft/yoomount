function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneValue(value[key]);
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

export function normalizeQueueTransportConfig(input = null) {
    if (input == null) {
        return {
            type: "local"
        };
    }

    if (typeof input === "string") {
        let url = resolveString(input);
        if (url == null) {
            return {
                type: "local"
            };
        }

        return {
            type: "worker",
            url: url
        };
    }

    if (typeof input !== "object") {
        return {
            type: "local"
        };
    }

    let type = resolveString(input.type) || "local";
    if (type === "local") {
        return {
            type: "local"
        };
    }

    if (type === "worker") {
        let url = resolveString(input.url);
        if (url == null) {
            throw new Error("queueTransport.type=worker requires url");
        }

        return {
            type: "worker",
            url: url,
            terminateOnDispose: input.terminateOnDispose !== false
        };
    }

    throw new Error('Unsupported queueTransport.type "' + type + '"');
}

export function cloneQueueTransportConfig(config = null) {
    return cloneValue(normalizeQueueTransportConfig(config));
}
