import {BUS_RECORDER_MODES} from "../bus/BusRecorder";
import {listBusRecordableFamilyProfiles} from "../bus/BusRecordableFamilyPolicy";
import {normalizeBusReplayRemapConfig} from "../bus/BusReplayRemap";
import {normalizeBusCausalityPolicy} from "../bus/BusCausalityPolicy";

export const RECORD_REPLAY_RECORDER_PHASES = Object.freeze([
    "send",
    "dispatch"
]);

export const RECORD_REPLAY_RECORDER_MODES = Object.freeze([
    BUS_RECORDER_MODES.TRACE_ALL_BUS,
    BUS_RECORDER_MODES.TRACE_DOMAIN,
    BUS_RECORDER_MODES.MACRO_RECORD,
    BUS_RECORDER_MODES.TRANSPORT_DEBUG
]);

export const RECORD_REPLAY_RECORDABLE_PROFILES = Object.freeze(listBusRecordableFamilyProfiles());

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function hasOwnProperty(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function normalizeNullableString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function normalizeBoolean(value, fallback = false) {
    return typeof value === "boolean" ? value : fallback;
}

function normalizePositiveInteger(value) {
    return Number.isInteger(value) && value > 0 ? value : null;
}

function normalizeStringArray(values = []) {
    if (!Array.isArray(values)) {
        return [];
    }

    let normalized = [];
    let seen = new Set();

    for (let i = 0; i < values.length; i++) {
        let value = normalizeNullableString(values[i]);
        if (value == null || seen.has(value)) {
            continue;
        }
        normalized.push(value);
        seen.add(value);
    }

    return normalized;
}

export function normalizeReplayPresetRefs(values = []) {
    let inputs = Array.isArray(values) ? values : [];
    let normalized = [];
    let seen = new Set();

    for (let i = 0; i < inputs.length; i++) {
        let input = inputs[i];
        let id = typeof input === "string"
            ? normalizeNullableString(input)
            : normalizeNullableString(input != null && typeof input === "object" ? input.id : null);

        if (id == null || seen.has(id)) {
            continue;
        }

        normalized.push({
            id: id
        });
        seen.add(id);
    }

    return normalized;
}

export function normalizeRecorderConfig(input = null) {
    let source = isPlainObject(input) ? input : {};
    let enabled = normalizeBoolean(source.enabled, false);
    let mode = normalizeNullableString(source.mode) || BUS_RECORDER_MODES.MACRO_RECORD;

    if (!RECORD_REPLAY_RECORDER_MODES.includes(mode)) {
        throw new Error("Unsupported recordReplay.recorder.mode \"" + mode + "\"");
    }

    let phases = normalizeStringArray(source.phases).filter((phase) => RECORD_REPLAY_RECORDER_PHASES.includes(phase));
    let allow = normalizeStringArray(source.allow);
    let recordableProfile = normalizeNullableString(source.recordableProfile);

    if (recordableProfile != null && !RECORD_REPLAY_RECORDABLE_PROFILES.includes(recordableProfile)) {
        throw new Error("Unsupported recordReplay.recorder.recordableProfile \"" + recordableProfile + "\"");
    }

    return {
        enabled: enabled,
        mode: mode,
        allowlistProfile: normalizeNullableString(source.allowlistProfile) || "default",
        allow: allow,
        recordableProfile: recordableProfile,
        recordableFamilies: normalizeStringArray(source.recordableFamilies),
        allowFamilies: normalizeStringArray(source.allowFamilies),
        allowRooms: normalizeStringArray(source.allowRooms),
        excludeNames: normalizeStringArray(source.excludeNames),
        excludeFamilies: normalizeStringArray(source.excludeFamilies),
        excludeRooms: normalizeStringArray(source.excludeRooms),
        phases: phases,
        includeRemote: normalizeBoolean(source.includeRemote, false),
        includePlatformUi: normalizeBoolean(source.includePlatformUi, false),
        includeTransient: normalizeBoolean(source.includeTransient, false),
        store: normalizeBoolean(source.store, true),
        console: normalizeBoolean(source.console, false),
        max: normalizePositiveInteger(source.max),
        logKey: normalizeNullableString(source.logKey),
        contributionStateKey: normalizeNullableString(source.contributionStateKey)
    };
}

export function normalizeReplayConfig(input = null) {
    let source = isPlainObject(input) ? input : {};
    let allow = normalizeStringArray(source.allow);

    let config = {
        allowlistProfile: normalizeNullableString(source.allowlistProfile) || "default",
        allow: allow,
        allowFamilies: normalizeStringArray(source.allowFamilies),
        allowRooms: normalizeStringArray(source.allowRooms),
        excludeNames: normalizeStringArray(source.excludeNames),
        excludeFamilies: normalizeStringArray(source.excludeFamilies),
        excludeRooms: normalizeStringArray(source.excludeRooms),
        remap: normalizeBusReplayRemapConfig(source.remap),
        includeTransient: normalizeBoolean(source.includeTransient, false),
        delayMs: normalizePositiveInteger(source.delayMs) || 0
    };

    if (hasOwnProperty(source, "causalityPolicy")) {
        config.causalityPolicy = normalizeBusCausalityPolicy(source.causalityPolicy);
    }

    return config;
}

export function normalizeRecordReplayDebugConfig(input = null) {
    if (typeof input === "boolean") {
        return {
            enabled: input
        };
    }

    let source = isPlainObject(input) ? input : {};

    return {
        enabled: normalizeBoolean(source.enabled, false)
    };
}

export function normalizeRecordReplayConfig(input = null) {
    let source = isPlainObject(input) ? input : {};

    return {
        presets: normalizeReplayPresetRefs(source.presets),
        recorder: normalizeRecorderConfig(source.recorder),
        replay: normalizeReplayConfig(source.replay),
        debug: normalizeRecordReplayDebugConfig(source.debug)
    };
}
