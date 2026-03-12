const UNSCOPED_ROUTE_KEY = "__unscoped__";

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

export function matchesRoomPath(room = null, expectedRoom = null) {
    let normalizedRoom = normalizeRoomPath(room);
    let normalizedExpectedRoom = normalizeRoomPath(expectedRoom);

    if (normalizedExpectedRoom == null) {
        return normalizedRoom == null;
    }

    if (normalizedRoom == null) {
        return false;
    }

    let chain = resolveRoomPathChain(normalizedRoom);
    return chain.includes(normalizedExpectedRoom);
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
