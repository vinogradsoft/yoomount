import {
    normalizeReplayPresetConfig
} from "./RecordReplayAssemblyConfig";
import {normalizeBusReplayRemapConfig} from "../bus/BusReplayRemap";
import {normalizeReplayPolicyConfig} from "../bus/ReplayPolicyConfig";

function normalizePresetId(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function resolvePresetId(input) {
    if (typeof input === "string") {
        return normalizePresetId(input);
    }
    if (input != null && typeof input === "object") {
        return normalizePresetId(input.id);
    }
    return null;
}

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function hasOwnProperty(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function hasInlinePresetDefinition(input = null) {
    return isPlainObject(input) && (
        hasOwnProperty(input, "macroRecordAllowlists") ||
        hasOwnProperty(input, "recorder") ||
        hasOwnProperty(input, "replay")
    );
}

function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (isPlainObject(value)) {
        let cloned = {};
        let keys = Object.getOwnPropertyNames(value);
        for (let i = 0; i < keys.length; i++) {
            cloned[keys[i]] = cloneValue(value[keys[i]]);
        }
        return cloned;
    }

    return value;
}

function resolveProfileAllowlist(preset = null, profileName = "default") {
    let allowlists = preset != null && preset.macroRecordAllowlists != null
        && typeof preset.macroRecordAllowlists === "object"
        ? preset.macroRecordAllowlists
        : {};
    let values = Array.isArray(allowlists[profileName]) ? allowlists[profileName] : [];
    return values.slice();
}

function createPresetFilterDefaults(policy = null) {
    let normalized = normalizeReplayPolicyConfig(policy);
    return {
        allowFamilies: normalized.allowFamilies,
        allowRooms: normalized.allowRooms,
        excludeNames: normalized.excludeNames,
        excludeFamilies: normalized.excludeFamilies,
        excludeRooms: normalized.excludeRooms
    };
}

function createReplayPolicyConfigWithoutRemap(policy = null) {
    let normalized = normalizeReplayPolicyConfig(policy);
    return {
        allow: normalized.allow,
        allowFamilies: normalized.allowFamilies,
        allowRooms: normalized.allowRooms,
        excludeNames: normalized.excludeNames,
        excludeFamilies: normalized.excludeFamilies,
        excludeRooms: normalized.excludeRooms,
        recordableFamilies: normalized.recordableFamilies,
        recordableProfile: normalized.recordableProfile,
        ...(Object.prototype.hasOwnProperty.call(policy || {}, "causalityPolicy")
            ? {
                causalityPolicy: cloneValue(policy.causalityPolicy)
            }
            : {})
    };
}

function createPolicyPackFromPreset(preset) {
    let recorderPolicy = createReplayPolicyConfigWithoutRemap(preset.recorder);
    let replayPolicy = createReplayPolicyConfigWithoutRemap(preset.replay);
    let replayRemap = normalizeBusReplayRemapConfig(
        preset.replay != null && hasOwnProperty(preset.replay, "remap")
            ? preset.replay.remap
            : null
    );

    return Object.freeze({
        id: preset.id,

        getDefaultMacroRecordAllowlist() {
            return resolveProfileAllowlist(preset, "default");
        },

        getDefaultMacroReplayAllowlist() {
            return resolveProfileAllowlist(preset, "default");
        },

        getRecorderPolicyConfig() {
            return cloneValue(recorderPolicy);
        },

        getReplayPolicyConfig() {
            return cloneValue(replayPolicy);
        },

        getReplayRemapConfig() {
            return cloneValue(replayRemap);
        }
    });
}

export function createReplayPresetFromConfig(input = null) {
    let normalized = normalizeReplayPresetConfig(input);
    if (normalized == null) {
        return null;
    }

    let preset = {
        id: normalized.id,
        macroRecordAllowlists: cloneValue(normalized.macroRecordAllowlists || {}),
        recorderDefaults: createPresetFilterDefaults(normalized.recorder),
        replayDefaults: createPresetFilterDefaults(normalized.replay),
        recorder: cloneValue(normalized.recorder || null),
        replay: cloneValue(normalized.replay || null)
    };
    preset.policyPack = createPolicyPackFromPreset(preset);
    return Object.freeze(preset);
}

export default class ReplayPresetCatalog {

    constructor({presets = []} = {}) {
        this.presets = new Map();
        this.registerAll(presets);
    }

    register(preset) {
        if (preset == null || typeof preset !== "object") {
            throw new Error("ReplayPresetCatalog.register preset must be an object");
        }

        let id = normalizePresetId(preset.id);
        if (id == null) {
            throw new Error("ReplayPresetCatalog preset.id is required");
        }

        this.presets.set(id, preset);
        return preset;
    }

    registerAll(presets = []) {
        if (!Array.isArray(presets)) {
            return this;
        }

        for (let i = 0; i < presets.length; i++) {
            this.register(presets[i]);
        }

        return this;
    }

    getPreset(id) {
        let normalizedId = normalizePresetId(id);
        if (normalizedId == null) {
            return null;
        }
        return this.presets.get(normalizedId) || null;
    }

    requirePreset(id) {
        let preset = this.getPreset(id);
        if (preset == null) {
            throw new Error("Unknown replay preset \"" + id + "\"");
        }
        return preset;
    }

    resolvePresets(inputs = []) {
        if (!Array.isArray(inputs)) {
            return [];
        }

        let resolved = [];
        let seen = new Set();

        for (let i = 0; i < inputs.length; i++) {
            let id = resolvePresetId(inputs[i]);
            if (id == null || seen.has(id)) {
                continue;
            }
            resolved.push(hasInlinePresetDefinition(inputs[i])
                ? createReplayPresetFromConfig(inputs[i])
                : this.requirePreset(id)
            );
            seen.add(id);
        }

        return resolved;
    }

    list() {
        return Array.from(this.presets.values());
    }
}
