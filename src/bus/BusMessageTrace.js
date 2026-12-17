let standaloneMessageCounter = 0;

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

function createStandaloneMessageId() {
    standaloneMessageCounter++;
    return "bus-msg-" + standaloneMessageCounter;
}

function resolveMessageIdFactory(createMessageId = null) {
    return typeof createMessageId === "function"
        ? createMessageId
        : createStandaloneMessageId;
}

function createGeneratedMessageId(createMessageId = null) {
    let factory = resolveMessageIdFactory(createMessageId);
    let messageId = resolveString(factory());
    return messageId != null ? messageId : createStandaloneMessageId();
}

function resolveJobBody(message = null) {
    let envelope = resolveObject(message);
    if (envelope == null || envelope.head !== "job") {
        return null;
    }

    let body = resolveObject(envelope.body);
    if (body == null || resolveString(body.name) == null) {
        return null;
    }

    return body;
}

function resolveTraceSource(source = null) {
    let object = resolveObject(source);
    if (object == null) {
        return null;
    }

    let pluginId = resolveString(object.pluginId);
    let instanceId = resolveString(object.instanceId);
    if (pluginId == null || instanceId == null) {
        return null;
    }

    return {
        pluginId: pluginId,
        instanceId: instanceId
    };
}

// A lifecycle event is a new message caused by its request, including after an async load.
export function createDerivedBusMessageMeta(parentMeta, payload = parentMeta) {
    if (resolveObject(payload) == null) {
        return payload;
    }
    let nextMeta = {...payload};
    delete nextMeta.messageId;
    delete nextMeta.source;
    delete nextMeta.causationId;
    let parent = resolveObject(parentMeta);
    let messageId = resolveString(parent?.messageId);
    let correlationId = resolveString(parent?.correlationId) || messageId;
    if (correlationId != null) {
        nextMeta.correlationId = correlationId;
    }
    if (messageId != null) {
        nextMeta.causationId = messageId;
    }
    return nextMeta;
}

export function enrichBusMessageTrace(message, {
    currentCausality = null,
    createMessageId = null,
    source = null
} = {}) {
    let body = resolveJobBody(message);
    if (body == null) {
        return message;
    }

    if (typeof body.meta !== "undefined" && resolveObject(body.meta) == null) {
        return message;
    }

    let current = resolveObject(currentCausality);
    let meta = resolveObject(body.meta) || {};
    let nextMeta = {
        ...meta
    };
    let changed = false;
    let messageId = resolveString(nextMeta.messageId);

    if (messageId == null) {
        messageId = createGeneratedMessageId(createMessageId);
        nextMeta.messageId = messageId;
        changed = true;
    }

    if (resolveString(nextMeta.correlationId) == null) {
        let correlationId = current != null ? resolveString(current.correlationId) : null;
        nextMeta.correlationId = correlationId != null ? correlationId : messageId;
        changed = true;
    }

    if (resolveString(nextMeta.causationId) == null && current != null) {
        let causationId = resolveString(current.messageId);
        if (causationId != null) {
            nextMeta.causationId = causationId;
            changed = true;
        }
    }

    if (typeof nextMeta.source === "undefined") {
        let resolvedSource = resolveTraceSource(source);
        if (resolvedSource != null) {
            nextMeta.source = resolvedSource;
            changed = true;
        }
    }

    if (!changed) {
        return message;
    }

    return {
        ...message,
        body: {
            ...body,
            meta: nextMeta
        }
    };
}

