import {matchesRoomPath} from "./RoomPath";

function setHasValue(set, value) {
    return set instanceof Set && set.has(value);
}

function setIsActive(set) {
    return set instanceof Set && set.size > 0;
}

function createDecision(ok, reason = null, details = {}) {
    return {
        ok: ok,
        reason: reason,
        ...details
    };
}

function findMatchingRoomRule(room = null, set = null) {
    if (!setIsActive(set)) {
        return null;
    }

    for (let value of set) {
        if (matchesRoomPath(room, value)) {
            return value;
        }
    }

    return null;
}

function createRoomMatchDiagnostics(allowRooms = null, excludeRooms = null) {
    return setIsActive(allowRooms) || setIsActive(excludeRooms)
        ? {
            allow: null,
            exclude: null
        }
        : null;
}

function createDecisionDetails(positiveMatches, roomMatches = null) {
    let details = {
        positiveMatches: positiveMatches
    };

    if (roomMatches != null) {
        details.roomMatches = roomMatches;
    }

    return details;
}

export function createBusMessageFilterDecision(classification = {}, {
    allowedByName = null,
    allowlist = null,
    allowFamilies = null,
    allowRooms = null,
    excludeNames = null,
    excludeFamilies = null,
    excludeRooms = null,
    requirePositiveMatch = false
} = {}) {
    let allowNames = allowedByName instanceof Set ? allowedByName : allowlist;
    let positiveMatches = {
        name: false,
        family: false,
        room: false
    };
    let roomMatches = createRoomMatchDiagnostics(allowRooms, excludeRooms);
    let matchedPositive = requirePositiveMatch !== true;

    if (setIsActive(allowNames)) {
        if (!setHasValue(allowNames, classification.normalizedName)) {
            return createDecision(false, "name-not-allowed", createDecisionDetails(positiveMatches, roomMatches));
        }
        positiveMatches.name = true;
        matchedPositive = true;
    }

    if (setIsActive(allowFamilies)) {
        if (!setHasValue(allowFamilies, classification.family)) {
            return createDecision(false, "family-not-allowed", createDecisionDetails(positiveMatches, roomMatches));
        }
        positiveMatches.family = true;
        matchedPositive = true;
    }

    if (setIsActive(allowRooms)) {
        let matchedAllowRoom = findMatchingRoomRule(classification.room, allowRooms);
        if (matchedAllowRoom == null) {
            return createDecision(false, "room-not-allowed", createDecisionDetails(positiveMatches, roomMatches));
        }
        roomMatches.allow = matchedAllowRoom;
        positiveMatches.room = true;
        matchedPositive = true;
    }

    if (setHasValue(excludeNames, classification.normalizedName)) {
        return createDecision(false, "name-excluded", createDecisionDetails(positiveMatches, roomMatches));
    }

    if (setHasValue(excludeFamilies, classification.family)) {
        return createDecision(false, "family-excluded", createDecisionDetails(positiveMatches, roomMatches));
    }

    let matchedExcludeRoom = findMatchingRoomRule(classification.room, excludeRooms);
    if (matchedExcludeRoom != null) {
        roomMatches.exclude = matchedExcludeRoom;
        return createDecision(false, "room-excluded", createDecisionDetails(positiveMatches, roomMatches));
    }

    if (!matchedPositive) {
        return createDecision(false, "missing-positive-filter-match", createDecisionDetails(positiveMatches, roomMatches));
    }

    return createDecision(true, null, createDecisionDetails(positiveMatches, roomMatches));
}

export function passesBusMessageFilters(classification = {}, filters = {}) {
    return createBusMessageFilterDecision(classification, filters).ok;
}
