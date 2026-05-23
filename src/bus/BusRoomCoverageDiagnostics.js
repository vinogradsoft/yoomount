function resolveObject(value = null) {
    return value != null && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function resolveString(value = null) {
    return typeof value === "string" && value.length > 0 ? value : null;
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

export function createBusRoomCoverage(items = []) {
    let source = Array.isArray(items) ? items : [];
    let roomCounts = new Map();
    let unscopedCount = 0;

    for (let i = 0; i < source.length; i++) {
        let item = resolveObject(source[i]);
        let room = item != null ? resolveString(item.room) : null;
        if (room == null) {
            unscopedCount++;
            continue;
        }
        incrementCount(roomCounts, room);
    }

    let rooms = countMapToList(roomCounts, "room");
    return {
        count: source.length,
        roomCount: rooms.length,
        unscopedCount: unscopedCount,
        rooms: rooms
    };
}
