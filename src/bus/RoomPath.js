const UNSCOPED_ROUTE_KEY = "__unscoped__";

export const ROOM_MATCH_SCOPES = Object.freeze({
    EXACT: "exact",
    BRANCH: "branch",
    CHILD: "child"
});

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeRoomPath(room = null) {
    return resolveString(room);
}

export function resolveRoomPathChain(room = null, {
    includeUnscoped = false
} = {}) {
    let normalized = normalizeRoomPath(room);
    if (normalized == null) {
        return [null];
    }

    let chain = [];
    let current = normalized;
    while (current != null) {
        chain.push(current);
        let separatorIndex = current.lastIndexOf(".");
        current = separatorIndex === -1
            ? null
            : current.substring(0, separatorIndex);
    }

    if (includeUnscoped) {
        chain.push(null);
    }

    return chain;
}

export function resolveRoomRouteKeys(room = null, {
    includeUnscoped = false
} = {}) {
    let chain = resolveRoomPathChain(room, {
        includeUnscoped: includeUnscoped
    });
    return chain.map((value) => value == null ? UNSCOPED_ROUTE_KEY : value);
}

function normalizeRoomMatchScope(scope = null, fallback = ROOM_MATCH_SCOPES.BRANCH) {
    let normalized = resolveString(scope);
    if (normalized === ROOM_MATCH_SCOPES.EXACT
        || normalized === ROOM_MATCH_SCOPES.BRANCH
        || normalized === ROOM_MATCH_SCOPES.CHILD) {
        return normalized;
    }
    return fallback;
}

export function normalizeRoomMatchRule(rule = null, {
    defaultScope = ROOM_MATCH_SCOPES.BRANCH
} = {}) {
    let raw = resolveString(rule);
    let scope = normalizeRoomMatchScope(defaultScope);
    let room = raw;

    if (raw == null) {
        return {
            raw: null,
            room: null,
            scope: ROOM_MATCH_SCOPES.EXACT
        };
    }

    if (raw.startsWith("=")) {
        scope = ROOM_MATCH_SCOPES.EXACT;
        room = raw.substring(1);
    } else if (raw.startsWith("exact:")) {
        scope = ROOM_MATCH_SCOPES.EXACT;
        room = raw.substring("exact:".length);
    } else if (raw.startsWith("branch:")) {
        scope = ROOM_MATCH_SCOPES.BRANCH;
        room = raw.substring("branch:".length);
    } else if (raw.endsWith("/**")) {
        scope = ROOM_MATCH_SCOPES.BRANCH;
        room = raw.substring(0, raw.length - "/**".length);
    } else if (raw.endsWith(".**")) {
        scope = ROOM_MATCH_SCOPES.BRANCH;
        room = raw.substring(0, raw.length - ".**".length);
    } else if (raw.endsWith("/*")) {
        scope = ROOM_MATCH_SCOPES.CHILD;
        room = raw.substring(0, raw.length - "/*".length);
    } else if (raw.endsWith(".*")) {
        scope = ROOM_MATCH_SCOPES.CHILD;
        room = raw.substring(0, raw.length - ".*".length);
    }

    return {
        raw: raw,
        room: normalizeRoomPath(room),
        scope: scope
    };
}

function matchesExactRoom(normalizedRoom = null, normalizedRule = null) {
    return normalizedRoom === normalizedRule;
}

function matchesBranchRoom(normalizedRoom = null, normalizedRule = null) {
    return normalizedRoom === normalizedRule || normalizedRoom.startsWith(normalizedRule + ".");
}

function matchesChildRoom(normalizedRoom = null, normalizedRule = null) {
    if (!normalizedRoom.startsWith(normalizedRule + ".")) {
        return false;
    }
    let suffix = normalizedRoom.substring(normalizedRule.length + 1);
    return suffix.length > 0 && suffix.indexOf(".") === -1;
}

export function matchRoomRule(room = null, rule = null, options = {}) {
    let normalizedRoom = normalizeRoomPath(room);
    let normalizedRule = normalizeRoomMatchRule(rule, options);
    let matched = false;

    if (normalizedRule.room == null) {
        matched = normalizedRoom == null;
    } else if (normalizedRoom == null) {
        matched = false;
    } else if (normalizedRule.scope === ROOM_MATCH_SCOPES.EXACT) {
        matched = matchesExactRoom(normalizedRoom, normalizedRule.room);
    } else if (normalizedRule.scope === ROOM_MATCH_SCOPES.CHILD) {
        matched = matchesChildRoom(normalizedRoom, normalizedRule.room);
    } else {
        matched = matchesBranchRoom(normalizedRoom, normalizedRule.room);
    }

    return {
        ok: matched,
        room: normalizedRoom,
        rule: normalizedRule.raw,
        ruleRoom: normalizedRule.room,
        scope: normalizedRule.scope
    };
}

export function matchesRoomPath(room = null, expectedRoom = null, options = {}) {
    return matchRoomRule(room, expectedRoom, options).ok;
}

export function matchesRoomSet(room = null, set = null) {
    if (!(set instanceof Set) || set.size === 0) {
        return false;
    }

    for (let value of set) {
        if (matchesRoomPath(room, value)) {
            return true;
        }
    }

    return false;
}

export {UNSCOPED_ROUTE_KEY};
