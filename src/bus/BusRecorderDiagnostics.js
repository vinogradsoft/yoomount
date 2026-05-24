import {createBusRoomCoverage} from "./BusRoomCoverageDiagnostics";
import {createBusTraceDiagnostics} from "./BusTraceDiagnostics";

function resolveArray(value = null) {
    return Array.isArray(value) ? value : [];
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
    return {
        count: Array.from(map.values()).reduce((total, count) => total + count, 0),
        rules: countMapToList(map, "rule")
    };
}

function createRecorderTraceSummary(records = []) {
    return createBusTraceDiagnostics(records).summary;
}

function appendDecisionDiagnostics(record, maps) {
    let decision = record != null && record.recordDecision != null
        ? record.recordDecision
        : null;
    if (decision == null || typeof decision !== "object") {
        return;
    }

    if (decision.ok !== true) {
        incrementCount(maps.recordReasons, decision.reason);
    }

    let semanticDecision = decision.semanticDecision;
    if (semanticDecision != null && semanticDecision.ok !== true) {
        incrementCount(maps.semanticReasons, semanticDecision.reason);
    }

    let familyDecision = decision.familyDecision;
    if (familyDecision != null && familyDecision.ok !== true) {
        incrementCount(maps.familyReasons, familyDecision.reason);
    }

    let filterDecision = decision.filterDecision;
    if (filterDecision == null || typeof filterDecision !== "object") {
        return;
    }
    if (filterDecision.ok !== true) {
        incrementCount(maps.filterReasons, filterDecision.reason);
    }

    let roomMatches = filterDecision.roomMatches != null && typeof filterDecision.roomMatches === "object"
        ? filterDecision.roomMatches
        : null;
    if (roomMatches == null) {
        return;
    }
    incrementCount(maps.allowRoomRules, roomMatches.allow);
    incrementCount(maps.excludeRoomRules, roomMatches.exclude);
}

export function createBusRecorderSummary(records = [], skipped = []) {
    let recordedRecords = resolveArray(records);
    let skippedRecords = resolveArray(skipped);
    let maps = {
        recordReasons: new Map(),
        semanticReasons: new Map(),
        familyReasons: new Map(),
        filterReasons: new Map(),
        allowRoomRules: new Map(),
        excludeRoomRules: new Map()
    };

    for (let i = 0; i < recordedRecords.length; i++) {
        appendDecisionDiagnostics(recordedRecords[i], maps);
    }
    for (let i = 0; i < skippedRecords.length; i++) {
        appendDecisionDiagnostics(skippedRecords[i], maps);
    }

    return {
        totalCount: recordedRecords.length + skippedRecords.length,
        recordedCount: recordedRecords.length,
        skippedCount: skippedRecords.length,
        replayableCount: recordedRecords.filter((record) => record != null && record.replayable === true).length,
        recordReasons: countMapToList(maps.recordReasons, "reason"),
        semanticReasons: countMapToList(maps.semanticReasons, "reason"),
        familyReasons: countMapToList(maps.familyReasons, "reason"),
        filterReasons: countMapToList(maps.filterReasons, "reason"),
        rooms: {
            recorded: createBusRoomCoverage(recordedRecords),
            skipped: createBusRoomCoverage(skippedRecords)
        },
        trace: {
            recorded: createRecorderTraceSummary(recordedRecords),
            skipped: createRecorderTraceSummary(skippedRecords)
        },
        roomMatches: {
            allow: createRoomMatchSummary(maps.allowRoomRules),
            exclude: createRoomMatchSummary(maps.excludeRoomRules)
        }
    };
}
