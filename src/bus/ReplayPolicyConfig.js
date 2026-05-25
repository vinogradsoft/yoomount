const ARRAY_KEYS = Object.freeze([
    "allow",
    "allowFamilies",
    "allowRooms",
    "excludeNames",
    "excludeFamilies",
    "excludeRooms",
    "recordableFamilies"
]);

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function hasOwnProperty(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (isPlainObject(value)) {
        let result = {};
        let keys = Object.getOwnPropertyNames(value);
        for (let i = 0; i < keys.length; i++) {
            result[keys[i]] = cloneValue(value[keys[i]]);
        }
        return result;
    }

    return value;
}

function normalizeString(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function normalizeStringArray(values = []) {
    if (!Array.isArray(values)) {
        return [];
    }

    let normalized = [];
    let seen = new Set();

    for (let i = 0; i < values.length; i++) {
        let value = normalizeString(values[i]);
        if (value == null || seen.has(value)) {
            continue;
        }
        normalized.push(value);
        seen.add(value);
    }

    return normalized;
}

function mergeStringArray(...inputs) {
    let merged = [];
    let seen = new Set();

    for (let i = 0; i < inputs.length; i++) {
        let values = normalizeStringArray(inputs[i]);
        for (let j = 0; j < values.length; j++) {
            if (seen.has(values[j])) {
                continue;
            }
            seen.add(values[j]);
            merged.push(values[j]);
        }
    }

    return merged;
}

function mergeBlockGraphWarnings(base = null, override = null) {
    if (base === true || override === true) {
        return true;
    }
    return mergeStringArray(base, override);
}

function mergeCausalityPolicyDefaults(base = null, override = null) {
    if (override === false) {
        return false;
    }
    if (base === false && override == null) {
        return false;
    }

    let left = isPlainObject(base) ? base : {};
    let right = isPlainObject(override) ? override : {};
    let merged = cloneValue(left);
    let keys = Object.getOwnPropertyNames(right);
    for (let i = 0; i < keys.length; i++) {
        merged[keys[i]] = cloneValue(right[keys[i]]);
    }

    if (hasOwnProperty(left, "blockGraphWarnings") || hasOwnProperty(right, "blockGraphWarnings")) {
        merged.blockGraphWarnings = mergeBlockGraphWarnings(left.blockGraphWarnings, right.blockGraphWarnings);
    }
    if (hasOwnProperty(left, "blockReplayWarnings") || hasOwnProperty(right, "blockReplayWarnings")) {
        merged.blockReplayWarnings = mergeBlockGraphWarnings(left.blockReplayWarnings, right.blockReplayWarnings);
    }

    return merged;
}

export function normalizeReplayPolicyConfig(input = null) {
    let source = isPlainObject(input) ? input : {};
    let normalized = {
        allow: [],
        allowFamilies: [],
        allowRooms: [],
        excludeNames: [],
        excludeFamilies: [],
        excludeRooms: [],
        recordableFamilies: [],
        recordableProfile: normalizeString(source.recordableProfile)
    };

    for (let i = 0; i < ARRAY_KEYS.length; i++) {
        let key = ARRAY_KEYS[i];
        normalized[key] = normalizeStringArray(source[key]);
    }

    if (hasOwnProperty(source, "causalityPolicy")) {
        normalized.causalityPolicy = cloneValue(source.causalityPolicy);
    }

    return normalized;
}

export function mergeReplayPolicyConfig(base = null, override = null) {
    let left = normalizeReplayPolicyConfig(base);
    let right = normalizeReplayPolicyConfig(override);
    let merged = {
        recordableProfile: right.recordableProfile || left.recordableProfile
    };

    for (let i = 0; i < ARRAY_KEYS.length; i++) {
        let key = ARRAY_KEYS[i];
        merged[key] = mergeStringArray(left[key], right[key]);
    }

    if (hasOwnProperty(base, "causalityPolicy") || hasOwnProperty(override, "causalityPolicy")) {
        merged.causalityPolicy = mergeCausalityPolicyDefaults(
            hasOwnProperty(base, "causalityPolicy") ? base.causalityPolicy : null,
            hasOwnProperty(override, "causalityPolicy") ? override.causalityPolicy : null
        );
    }

    return normalizeReplayPolicyConfig(merged);
}

export function applyReplayPolicyDefaults(config = null, defaults = null) {
    let source = isPlainObject(config) ? config : {};
    let policy = normalizeReplayPolicyConfig(defaults);
    let merged = {
        ...source
    };

    for (let i = 0; i < ARRAY_KEYS.length; i++) {
        let key = ARRAY_KEYS[i];
        let current = normalizeStringArray(source[key]);
        if (current.length === 0 && policy[key].length > 0) {
            merged[key] = policy[key].slice();
        }
    }

    if (normalizeString(source.recordableProfile) == null && policy.recordableProfile != null) {
        merged.recordableProfile = policy.recordableProfile;
    }

    return merged;
}
