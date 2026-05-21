import {matchesRoomSet} from "./RoomPath";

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
    let matchedPositive = requirePositiveMatch !== true;

    if (setIsActive(allowNames)) {
        if (!setHasValue(allowNames, classification.normalizedName)) {
            return createDecision(false, "name-not-allowed", {
                positiveMatches: positiveMatches
            });
        }
        positiveMatches.name = true;
        matchedPositive = true;
    }

    if (setIsActive(allowFamilies)) {
        if (!setHasValue(allowFamilies, classification.family)) {
            return createDecision(false, "family-not-allowed", {
                positiveMatches: positiveMatches
            });
        }
        positiveMatches.family = true;
        matchedPositive = true;
    }

    if (setIsActive(allowRooms)) {
        if (!matchesRoomSet(classification.room, allowRooms)) {
            return createDecision(false, "room-not-allowed", {
                positiveMatches: positiveMatches
            });
        }
        positiveMatches.room = true;
        matchedPositive = true;
    }

    if (setHasValue(excludeNames, classification.normalizedName)) {
        return createDecision(false, "name-excluded", {
            positiveMatches: positiveMatches
        });
    }

    if (setHasValue(excludeFamilies, classification.family)) {
        return createDecision(false, "family-excluded", {
            positiveMatches: positiveMatches
        });
    }

    if (matchesRoomSet(classification.room, excludeRooms)) {
        return createDecision(false, "room-excluded", {
            positiveMatches: positiveMatches
        });
    }

    if (!matchedPositive) {
        return createDecision(false, "missing-positive-filter-match", {
            positiveMatches: positiveMatches
        });
    }

    return createDecision(true, null, {
        positiveMatches: positiveMatches
    });
}

export function passesBusMessageFilters(classification = {}, filters = {}) {
    return createBusMessageFilterDecision(classification, filters).ok;
}
