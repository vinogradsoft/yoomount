function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function createJobMessage(name, {
    meta = undefined,
    family = null,
    room = null,
    semantic = null,
    transient = null,
    priority = 1,
    sessionId = null
} = {}) {
    let body = {
        name: name,
        priority: Number.isInteger(priority) ? priority : 1
    };

    if (typeof meta !== "undefined") {
        body.meta = meta;
    }

    let normalizedFamily = resolveString(family);
    if (normalizedFamily != null) {
        body.family = normalizedFamily;
    }

    let normalizedRoom = resolveString(room);
    if (normalizedRoom != null) {
        body.room = normalizedRoom;
    }

    let normalizedSemantic = resolveString(semantic);
    if (normalizedSemantic != null) {
        body.semantic = normalizedSemantic;
    }

    if (typeof transient === "boolean") {
        body.transient = transient;
    }

    let normalizedSessionId = resolveString(sessionId);
    if (normalizedSessionId != null) {
        body.sessionId = normalizedSessionId;
    }

    return {
        head: "job",
        body: body
    };
}
