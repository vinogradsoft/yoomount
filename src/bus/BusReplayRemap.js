import {matchesRoomPath, matchesRoomSet} from "./RoomPath";

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function hasOwn(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
}

function assertPlainObject(value = null, path) {
    if (value == null) {
        return {};
    }

    if (!isPlainObject(value)) {
        throw new Error("Replay remap " + path + " must be an object");
    }

    return value;
}

function assertKnownKeys(source, allowedKeys, path) {
    let allowed = new Set(allowedKeys);
    let keys = Object.getOwnPropertyNames(source);

    for (let i = 0; i < keys.length; i++) {
        if (!allowed.has(keys[i])) {
            throw new Error("Unsupported replay remap field " + path + "." + keys[i]);
        }
    }
}

function assertNoContextAliasFields(source, path) {
    if (hasOwn(source, "contextAlias") || hasOwn(source, "contextAliases")) {
        throw new Error(
            "Replay remap " + path + " must not declare contextAlias; context aliases belong to replay policy packs"
        );
    }
}

function normalizeStringMap(input = null, path) {
    let source = assertPlainObject(input, path);
    let result = {};
    let keys = Object.getOwnPropertyNames(source).sort();

    for (let i = 0; i < keys.length; i++) {
        let from = resolveString(keys[i]);
        let to = resolveString(source[keys[i]]);
        if (from == null) {
            throw new Error("Replay remap " + path + " keys must be non-empty strings");
        }
        if (to == null) {
            throw new Error("Replay remap " + path + " values must be non-empty strings");
        }
        if (from === to) {
            continue;
        }
        result[from] = to;
    }

    return result;
}

function normalizeStringArray(values = [], path = null) {
    if (!Array.isArray(values)) {
        throw new Error("Replay remap " + path + " must be an array of strings");
    }

    let normalized = [];
    let seen = new Set();

    for (let i = 0; i < values.length; i++) {
        let value = resolveString(values[i]);
        if (value == null || seen.has(value)) {
            continue;
        }
        normalized.push(value);
        seen.add(value);
    }

    return normalized;
}

function normalizeOptionalStringArray(source, key, path) {
    return hasOwn(source, key)
        ? normalizeStringArray(source[key], path + "." + key)
        : [];
}

function normalizeParticipantMatch(input = null, path) {
    let source = assertPlainObject(input, path);
    if (hasOwn(source, "pluginId")) {
        throw new Error("Replay remap " + path + " plugin match must use pluginIds");
    }
    if (hasOwn(source, "instanceId") || hasOwn(source, "instanceName") || hasOwn(source, "instanceNames")) {
        throw new Error("Replay remap " + path + " instance match must use instanceIds");
    }
    assertKnownKeys(source, ["pluginIds", "instanceIds"], path);

    return {
        pluginIds: normalizeOptionalStringArray(source, "pluginIds", path),
        instanceIds: normalizeOptionalStringArray(source, "instanceIds", path)
    };
}

function normalizeRuleMatch(input = null, path) {
    let source = assertPlainObject(input, path);
    assertKnownKeys(source, ["names", "families", "rooms", "source", "target"], path);

    return {
        names: normalizeOptionalStringArray(source, "names", path),
        families: normalizeOptionalStringArray(source, "families", path),
        rooms: normalizeOptionalStringArray(source, "rooms", path),
        source: normalizeParticipantMatch(source.source, path + ".source"),
        target: normalizeParticipantMatch(source.target, path + ".target")
    };
}

function normalizeRule(input = null, index = 0) {
    if (!isPlainObject(input)) {
        throw new Error("Replay remap rules[" + index + "] must be an object");
    }

    assertNoContextAliasFields(input, "rules[" + index + "]");
    assertKnownKeys(input, ["id", "match", "contextIds", "instanceIds", "overrides"], "rules[" + index + "]");
    if (hasOwn(input, "id") && resolveString(input.id) == null) {
        throw new Error("Replay remap rules[" + index + "].id must be a non-empty string");
    }

    let id = resolveString(input.id) || "rule:" + (index + 1);
    return {
        id: id,
        match: normalizeRuleMatch(input.match, "rules[" + index + "].match"),
        contextIds: normalizeStringMap(input.contextIds, "rules[" + index + "].contextIds"),
        instanceIds: normalizeStringMap(input.instanceIds, "rules[" + index + "].instanceIds"),
        overrides: hasOwn(input, "overrides")
            ? normalizeStringArray(input.overrides, "rules[" + index + "].overrides")
            : []
    };
}

function normalizeRules(values = []) {
    if (!Array.isArray(values)) {
        throw new Error("Replay remap rules must be an array");
    }

    let rules = [];

    for (let i = 0; i < values.length; i++) {
        let rule = normalizeRule(values[i], i);
        rules.push(rule);
    }

    return rules;
}

function assertUniqueRuleIds(rules = []) {
    let seen = new Map();

    for (let i = 0; i < rules.length; i++) {
        let id = rules[i].id;
        if (seen.has(id)) {
            throw new Error("Duplicate replay remap rule id \"" + id + "\"");
        }
        seen.set(id, i);
    }
}

function getMeta(raw) {
    let body = raw != null && raw.body != null && typeof raw.body === "object"
        ? raw.body
        : null;
    return body != null && isPlainObject(body.meta) ? body.meta : null;
}

function getReplayDescriptor(raw, descriptor = null) {
    let body = raw != null && raw.body != null && typeof raw.body === "object"
        ? raw.body
        : {};
    let meta = isPlainObject(body.meta) ? body.meta : {};
    let source = isPlainObject(meta.source) ? meta.source : {};
    let target = isPlainObject(meta.target) ? meta.target : {};
    let direct = isPlainObject(descriptor) ? descriptor : {};

    return {
        normalizedName: resolveString(direct.normalizedName) || resolveString(body.name),
        family: resolveString(direct.family) || resolveString(body.family),
        room: resolveString(direct.room) || resolveString(body.room),
        source: {
            pluginId: resolveString(source.pluginId),
            instanceId: resolveString(source.instanceId)
        },
        target: {
            pluginId: resolveString(target.pluginId),
            instanceId: resolveString(target.instanceId)
        }
    };
}

function matchesStringValues(value, values = []) {
    return values.length === 0 || values.includes(value);
}

function matchesRooms(room, rooms = []) {
    return rooms.length === 0 || matchesRoomSet(room, new Set(rooms));
}

function findMatchingRoomRule(room = null, rooms = []) {
    for (let i = 0; i < rooms.length; i++) {
        if (matchesRoomPath(room, rooms[i])) {
            return rooms[i];
        }
    }

    return null;
}

function matchesParticipant(participant = {}, match = {}) {
    return matchesStringValues(participant.pluginId, match.pluginIds) &&
        matchesStringValues(participant.instanceId, match.instanceIds);
}

function matchesRule(rule, descriptor) {
    let match = rule.match;
    return matchesStringValues(descriptor.normalizedName, match.names) &&
        matchesStringValues(descriptor.family, match.families) &&
        matchesRooms(descriptor.room, match.rooms) &&
        matchesParticipant(descriptor.source, match.source) &&
        matchesParticipant(descriptor.target, match.target);
}

function createEntryMap(values = {}, {
    source = "global",
    ruleId = null
} = {}) {
    let entries = {};
    let keys = Object.getOwnPropertyNames(values);
    for (let i = 0; i < keys.length; i++) {
        entries[keys[i]] = {
            to: values[keys[i]],
            source: source,
            ruleId: ruleId
        };
    }
    return entries;
}

function createRuleRemapConflict(kind, from, previous, next) {
    return {
        code: "conflicting-remap-rule",
        kind: kind,
        from: from,
        previous: {
            to: previous.to,
            ruleId: previous.ruleId
        },
        next: {
            to: next.to,
            ruleId: next.ruleId
        }
    };
}

function createRuleRemapOverride(kind, from, previous, next) {
    return {
        code: "overridden-remap-rule",
        kind: kind,
        from: from,
        previous: {
            to: previous.to,
            ruleId: previous.ruleId
        },
        next: {
            to: next.to,
            ruleId: next.ruleId
        }
    };
}

function putRuleEntry(target, kind, from, next, rule, conflicts, overrides) {
    let previous = target[from];
    if (previous != null &&
        previous.source === "rule" &&
        previous.to !== next.to &&
        rule.overrides.includes(previous.ruleId)) {
        overrides.push(createRuleRemapOverride(kind, from, previous, next));
    } else if (previous != null &&
        previous.source === "rule" &&
        previous.to !== next.to) {
        conflicts.push(createRuleRemapConflict(kind, from, previous, next));
    }

    target[from] = next;
}

function applyRuleMapEntries(target, kind, rule, values, conflicts, overrides) {
    let entries = createEntryMap(values, {
        source: "rule",
        ruleId: rule.id
    });
    let keys = Object.getOwnPropertyNames(entries);

    for (let i = 0; i < keys.length; i++) {
        putRuleEntry(target, kind, keys[i], entries[keys[i]], rule, conflicts, overrides);
    }
}

function createEffectiveRemap(config, descriptor) {
    let contextIds = createEntryMap(config.contextIds);
    let instanceIds = createEntryMap(config.instanceIds);
    let matchedRuleIds = [];
    let conflicts = [];
    let overrides = [];

    for (let i = 0; i < config.rules.length; i++) {
        let rule = config.rules[i];
        if (!matchesRule(rule, descriptor)) {
            continue;
        }
        matchedRuleIds.push(rule.id);
        applyRuleMapEntries(contextIds, "contextId", rule, rule.contextIds, conflicts, overrides);
        applyRuleMapEntries(instanceIds, "instanceId", rule, rule.instanceIds, conflicts, overrides);
    }

    return {
        contextIds: contextIds,
        instanceIds: instanceIds,
        matchedRuleIds: matchedRuleIds,
        conflicts: conflicts,
        overrides: overrides
    };
}

function resolveEntryMapValue(map, value) {
    let key = resolveString(value);
    if (key == null || !hasOwn(map, key)) {
        return null;
    }
    return map[key];
}

function applyMetaStringRemap(meta, key, map, kind, applied) {
    if (meta == null || !hasOwn(meta, key)) {
        return;
    }

    let entry = resolveEntryMapValue(map, meta[key]);
    if (entry == null) {
        return;
    }

    let from = meta[key];
    meta[key] = entry.to;
    applied.push({
        kind: kind,
        path: "meta." + key,
        from: from,
        to: entry.to,
        source: entry.source,
        ruleId: entry.ruleId
    });
}

function applyParticipantInstanceRemap(meta, participantKey, map, applied) {
    if (meta == null || !isPlainObject(meta[participantKey])) {
        return;
    }

    let participant = meta[participantKey];
    let entry = resolveEntryMapValue(map, participant.instanceId);
    if (entry == null) {
        return;
    }

    let from = participant.instanceId;
    participant.instanceId = entry.to;
    applied.push({
        kind: "instanceId",
        path: "meta." + participantKey + ".instanceId",
        from: from,
        to: entry.to,
        source: entry.source,
        ruleId: entry.ruleId
    });
}

export function normalizeBusReplayRemapConfig(input = null) {
    let source = assertPlainObject(input, "config");
    assertNoContextAliasFields(source, "config");
    assertKnownKeys(source, ["contextIds", "instanceIds", "rules"], "config");

    let config = {
        contextIds: normalizeStringMap(source.contextIds, "contextIds"),
        instanceIds: normalizeStringMap(source.instanceIds, "instanceIds"),
        rules: hasOwn(source, "rules") ? normalizeRules(source.rules) : []
    };
    assertUniqueRuleIds(config.rules);
    return config;
}

export function mergeBusReplayRemapConfig(base = null, override = null) {
    let baseConfig = normalizeBusReplayRemapConfig(base);
    let overrideConfig = normalizeBusReplayRemapConfig(override);
    let config = {
        contextIds: {
            ...baseConfig.contextIds,
            ...overrideConfig.contextIds
        },
        instanceIds: {
            ...baseConfig.instanceIds,
            ...overrideConfig.instanceIds
        },
        rules: baseConfig.rules.concat(overrideConfig.rules)
    };
    assertUniqueRuleIds(config.rules);
    return config;
}

export function hasBusReplayRemapRules(remap = null) {
    let config = normalizeBusReplayRemapConfig(remap);
    return Object.getOwnPropertyNames(config.contextIds).length > 0 ||
        Object.getOwnPropertyNames(config.instanceIds).length > 0 ||
        config.rules.length > 0;
}

export function applyBusReplayRemap(raw, remap = null, descriptor = null) {
    let config = normalizeBusReplayRemapConfig(remap);
    let replayDescriptor = getReplayDescriptor(raw, descriptor);
    let effective = createEffectiveRemap(config, replayDescriptor);
    let applied = [];
    let meta = getMeta(raw);

    if (meta != null) {
        applyMetaStringRemap(meta, "contextId", effective.contextIds, "contextId", applied);
        applyMetaStringRemap(meta, "id", effective.contextIds, "contextId", applied);
        applyMetaStringRemap(meta, "tabId", effective.contextIds, "contextId", applied);
        applyParticipantInstanceRemap(meta, "source", effective.instanceIds, applied);
        applyParticipantInstanceRemap(meta, "target", effective.instanceIds, applied);
    }

    return {
        raw: raw,
        applied: applied,
        descriptor: replayDescriptor,
        matchedRuleIds: effective.matchedRuleIds,
        conflicts: effective.conflicts,
        overrides: effective.overrides
    };
}

function createMappingEntries(config) {
    let entries = [];

    function pushEntries(kind, values, source, ruleId = null) {
        let keys = Object.getOwnPropertyNames(values);
        for (let i = 0; i < keys.length; i++) {
            entries.push({
                kind: kind,
                from: keys[i],
                to: values[keys[i]],
                source: source,
                ruleId: ruleId
            });
        }
    }

    pushEntries("contextId", config.contextIds, "global");
    pushEntries("instanceId", config.instanceIds, "global");

    for (let i = 0; i < config.rules.length; i++) {
        pushEntries("contextId", config.rules[i].contextIds, "rule", config.rules[i].id);
        pushEntries("instanceId", config.rules[i].instanceIds, "rule", config.rules[i].id);
    }

    return entries;
}

function createMappingKey(entry) {
    return [
        entry.kind,
        entry.from,
        entry.to,
        entry.source,
        entry.ruleId || ""
    ].join("\u0000");
}

function createOverriddenMappingKey(entry) {
    return createMappingKey({
        kind: entry.kind,
        from: entry.from,
        to: entry.previous.to,
        source: "rule",
        ruleId: entry.previous.ruleId
    });
}

function incrementCount(map, key) {
    if (typeof key !== "string" || key.length === 0) {
        return;
    }

    map.set(key, (map.get(key) || 0) + 1);
}

function countMapToList(map, keyName) {
    return Array.from(map.entries())
        .map(([value, count]) => ({
            [keyName]: value,
            count: count
        }))
        .sort((first, second) => first[keyName].localeCompare(second[keyName]));
}

function createRoomMatchSummary(map) {
    let rules = countMapToList(map, "rule");
    return {
        count: rules.reduce((total, entry) => total + entry.count, 0),
        rules: rules
    };
}

function resolveRuleRoomMatch(rule = null, item = null) {
    let rooms = rule != null && rule.match != null && Array.isArray(rule.match.rooms)
        ? rule.match.rooms
        : [];
    if (rooms.length === 0) {
        return null;
    }

    return findMatchingRoomRule(item != null ? item.room : null, rooms);
}

function createMatchedRuleDiagnostic(rule = null, item = null, ruleId = null) {
    let id = rule != null ? rule.id : ruleId;
    let entry = {
        id: id
    };
    let roomMatch = resolveRuleRoomMatch(rule, item);
    if (roomMatch != null) {
        entry.roomMatch = roomMatch;
    }
    return entry;
}

function createRuleSummary(rule, plan) {
    let matchedCount = 0;
    let appliedCount = 0;
    let roomMatches = new Map();

    for (let i = 0; i < plan.length; i++) {
        let item = plan[i];
        if (Array.isArray(item.matchedRuleIds) && item.matchedRuleIds.includes(rule.id)) {
            matchedCount += 1;
            incrementCount(roomMatches, resolveRuleRoomMatch(rule, item));
        }
        let applied = Array.isArray(item.remap) ? item.remap : [];
        for (let j = 0; j < applied.length; j++) {
            if (applied[j].ruleId === rule.id) {
                appliedCount += 1;
            }
        }
    }

    return {
        id: rule.id,
        match: rule.match,
        contextIds: rule.contextIds,
        instanceIds: rule.instanceIds,
        overrides: rule.overrides,
        matchedCount: matchedCount,
        appliedCount: appliedCount,
        roomMatches: createRoomMatchSummary(roomMatches)
    };
}

export function createBusReplayRemapDiagnostics(plan = [], remap = null) {
    let config = normalizeBusReplayRemapConfig(remap);
    let items = Array.isArray(plan) ? plan : [];
    let rulesById = new Map(config.rules.map((rule) => [rule.id, rule]));
    let appliedKeys = new Set();
    let applications = [];
    let roomMatches = new Map();
    let conflicts = [];
    let overrides = [];
    let overriddenMappingKeys = new Set();

    for (let i = 0; i < items.length; i++) {
        let item = items[i];
        let applied = Array.isArray(item != null ? item.remap : null) ? item.remap : [];
        let itemConflicts = Array.isArray(item != null ? item.remapConflicts : null) ? item.remapConflicts : [];
        let itemOverrides = Array.isArray(item != null ? item.remapOverrides : null) ? item.remapOverrides : [];
        let matchedRuleIds = Array.isArray(item != null ? item.matchedRuleIds : null)
            ? item.matchedRuleIds
            : [];
        let matchedRules = matchedRuleIds.map((ruleId) => {
            let rule = rulesById.get(ruleId) || null;
            let diagnostic = createMatchedRuleDiagnostic(rule, item, ruleId);
            incrementCount(roomMatches, diagnostic.roomMatch);
            return diagnostic;
        });

        if (applied.length > 0 || matchedRuleIds.length > 0) {
            applications.push({
                index: item.index,
                normalizedName: item.normalizedName,
                family: item.family,
                room: item.room,
                matchedRuleIds: matchedRuleIds,
                matchedRules: matchedRules,
                applied: applied
            });
        }

        for (let j = 0; j < itemConflicts.length; j++) {
            conflicts.push({
                index: item.index,
                normalizedName: item.normalizedName,
                family: item.family,
                room: item.room,
                ...itemConflicts[j]
            });
        }

        for (let j = 0; j < itemOverrides.length; j++) {
            let entry = {
                index: item.index,
                normalizedName: item.normalizedName,
                family: item.family,
                room: item.room,
                ...itemOverrides[j]
            };
            overrides.push(entry);
            overriddenMappingKeys.add(createOverriddenMappingKey(entry));
        }

        for (let j = 0; j < applied.length; j++) {
            appliedKeys.add(createMappingKey(applied[j]));
        }
    }

    let unusedMappings = createMappingEntries(config)
        .filter((entry) => !appliedKeys.has(createMappingKey(entry)) && !overriddenMappingKeys.has(createMappingKey(entry)));
    let rules = config.rules.map((rule) => createRuleSummary(rule, items));
    let unusedRules = rules.filter((rule) => rule.matchedCount === 0);
    let warnings = unusedMappings.map((entry) => ({
        code: "unused-remap-mapping",
        ...entry
    })).concat(unusedRules.map((rule) => ({
        code: "unused-remap-rule",
        ruleId: rule.id
    })));

    return {
        active: hasBusReplayRemapRules(config),
        global: {
            contextIds: config.contextIds,
            instanceIds: config.instanceIds
        },
        rules: rules,
        roomMatches: createRoomMatchSummary(roomMatches),
        applications: applications,
        conflicts: conflicts,
        overrides: overrides,
        unusedMappings: unusedMappings,
        unusedRules: unusedRules.map((rule) => rule.id),
        warnings: warnings
    };
}
