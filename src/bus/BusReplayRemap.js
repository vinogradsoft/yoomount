function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function normalizeStringMap(input = null) {
    let source = isPlainObject(input) ? input : {};
    let result = {};
    let keys = Object.getOwnPropertyNames(source).sort();

    for (let i = 0; i < keys.length; i++) {
        let from = resolveString(keys[i]);
        let to = resolveString(source[keys[i]]);
        if (from == null || to == null || from === to) {
            continue;
        }
        result[from] = to;
    }

    return result;
}

function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
}

function resolveMapValue(map, value) {
    let key = resolveString(value);
    if (key == null || !hasOwn(map, key)) {
        return null;
    }
    return map[key];
}

function getMeta(raw) {
    let body = raw != null && raw.body != null && typeof raw.body === "object"
        ? raw.body
        : null;
    return body != null && isPlainObject(body.meta) ? body.meta : null;
}

function applyMetaStringRemap(meta, key, map, kind, applied) {
    if (meta == null || !hasOwn(meta, key)) {
        return;
    }

    let to = resolveMapValue(map, meta[key]);
    if (to == null) {
        return;
    }

    let from = meta[key];
    meta[key] = to;
    applied.push({
        kind: kind,
        path: "meta." + key,
        from: from,
        to: to
    });
}

function applyParticipantInstanceRemap(meta, participantKey, map, applied) {
    if (meta == null || !isPlainObject(meta[participantKey])) {
        return;
    }

    let participant = meta[participantKey];
    let to = resolveMapValue(map, participant.instanceId);
    if (to == null) {
        return;
    }

    let from = participant.instanceId;
    participant.instanceId = to;
    applied.push({
        kind: "instanceId",
        path: "meta." + participantKey + ".instanceId",
        from: from,
        to: to
    });
}

export function normalizeBusReplayRemapConfig(input = null) {
    let source = isPlainObject(input) ? input : {};
    return {
        contextIds: normalizeStringMap(source.contextIds),
        instanceIds: normalizeStringMap(source.instanceIds)
    };
}

export function mergeBusReplayRemapConfig(base = null, override = null) {
    let baseConfig = normalizeBusReplayRemapConfig(base);
    let overrideConfig = normalizeBusReplayRemapConfig(override);
    return {
        contextIds: {
            ...baseConfig.contextIds,
            ...overrideConfig.contextIds
        },
        instanceIds: {
            ...baseConfig.instanceIds,
            ...overrideConfig.instanceIds
        }
    };
}

export function hasBusReplayRemapRules(remap = null) {
    let config = normalizeBusReplayRemapConfig(remap);
    return Object.getOwnPropertyNames(config.contextIds).length > 0 ||
        Object.getOwnPropertyNames(config.instanceIds).length > 0;
}

export function applyBusReplayRemap(raw, remap = null) {
    let config = normalizeBusReplayRemapConfig(remap);
    let applied = [];
    let meta = getMeta(raw);

    if (meta != null) {
        applyMetaStringRemap(meta, "contextId", config.contextIds, "contextId", applied);
        applyMetaStringRemap(meta, "id", config.contextIds, "contextId", applied);
        applyMetaStringRemap(meta, "tabId", config.contextIds, "contextId", applied);
        applyMetaStringRemap(meta, "instanceId", config.instanceIds, "instanceId", applied);
        applyParticipantInstanceRemap(meta, "source", config.instanceIds, applied);
        applyParticipantInstanceRemap(meta, "target", config.instanceIds, applied);
    }

    return {
        raw: raw,
        applied: applied
    };
}
