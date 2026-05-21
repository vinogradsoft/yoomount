export const BUS_MESSAGE_FAMILIES = Object.freeze({
    COMMAND: "command",
    REQUEST: "request",
    EVENT: "event",
    FACT: "fact",
    DOMAIN: "domain",
    RUNTIME: "runtime",
    LIFECYCLE_POLICY: "lifecycle-policy",
    PLATFORM_UI: "platform-ui",
    TRANSPORT_DEBUG: "transport-debug"
});

export const BUS_RECORDABLE_FAMILY_PROFILES = Object.freeze({
    ALL: "all",
    SEMANTIC_COMMANDS: "semantic-commands",
    SEMANTIC_TRACE: "semantic-trace",
    DOMAIN_TRACE: "domain-trace",
    PLATFORM_UI: "platform-ui",
    TRANSPORT_DEBUG: "transport-debug"
});

const PROFILE_FAMILIES = Object.freeze({
    [BUS_RECORDABLE_FAMILY_PROFILES.ALL]: null,
    [BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS]: Object.freeze([
        BUS_MESSAGE_FAMILIES.COMMAND,
        BUS_MESSAGE_FAMILIES.REQUEST,
        BUS_MESSAGE_FAMILIES.DOMAIN
    ]),
    [BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_TRACE]: Object.freeze([
        BUS_MESSAGE_FAMILIES.COMMAND,
        BUS_MESSAGE_FAMILIES.REQUEST,
        BUS_MESSAGE_FAMILIES.EVENT,
        BUS_MESSAGE_FAMILIES.FACT,
        BUS_MESSAGE_FAMILIES.DOMAIN
    ]),
    [BUS_RECORDABLE_FAMILY_PROFILES.DOMAIN_TRACE]: Object.freeze([
        BUS_MESSAGE_FAMILIES.COMMAND,
        BUS_MESSAGE_FAMILIES.REQUEST,
        BUS_MESSAGE_FAMILIES.EVENT,
        BUS_MESSAGE_FAMILIES.FACT,
        BUS_MESSAGE_FAMILIES.DOMAIN,
        BUS_MESSAGE_FAMILIES.PLATFORM_UI
    ]),
    [BUS_RECORDABLE_FAMILY_PROFILES.PLATFORM_UI]: Object.freeze([
        BUS_MESSAGE_FAMILIES.PLATFORM_UI
    ]),
    [BUS_RECORDABLE_FAMILY_PROFILES.TRANSPORT_DEBUG]: Object.freeze([
        BUS_MESSAGE_FAMILIES.TRANSPORT_DEBUG
    ])
});

const DEFAULT_PROFILE_BY_RECORDER_MODE = Object.freeze({
    "trace-all-bus": BUS_RECORDABLE_FAMILY_PROFILES.ALL,
    "trace-domain": BUS_RECORDABLE_FAMILY_PROFILES.DOMAIN_TRACE,
    "macro-record": BUS_RECORDABLE_FAMILY_PROFILES.SEMANTIC_COMMANDS,
    "transport-debug": BUS_RECORDABLE_FAMILY_PROFILES.TRANSPORT_DEBUG
});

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

function createDecision(ok, reason = null, {
    mode = null,
    profile = null,
    family = null,
    recordableFamilies = null,
    source = "profile"
} = {}) {
    return {
        ok: ok,
        reason: reason,
        mode: mode,
        profile: profile,
        family: family,
        recordableFamilies: recordableFamilies,
        source: source
    };
}

export function listBusRecordableFamilyProfiles() {
    return Object.values(BUS_RECORDABLE_FAMILY_PROFILES);
}

export function getDefaultBusRecordableProfileForMode(mode = null) {
    let normalizedMode = normalizeString(mode);
    return Object.prototype.hasOwnProperty.call(DEFAULT_PROFILE_BY_RECORDER_MODE, normalizedMode)
        ? DEFAULT_PROFILE_BY_RECORDER_MODE[normalizedMode]
        : BUS_RECORDABLE_FAMILY_PROFILES.ALL;
}

export function getBusRecordableProfileFamilies(profile = null) {
    let normalizedProfile = normalizeString(profile) || BUS_RECORDABLE_FAMILY_PROFILES.ALL;
    if (!Object.prototype.hasOwnProperty.call(PROFILE_FAMILIES, normalizedProfile)) {
        return undefined;
    }

    let families = PROFILE_FAMILIES[normalizedProfile];
    return families == null ? null : families.slice();
}

export function createBusRecordableFamilyDecision(classification = {}, {
    mode = null,
    profile = null,
    recordableFamilies = null
} = {}) {
    let family = normalizeString(classification != null ? classification.family : null);
    let normalizedProfile = normalizeString(profile) || getDefaultBusRecordableProfileForMode(mode);
    let explicitFamilies = normalizeStringArray(recordableFamilies);
    let families = explicitFamilies.length > 0
        ? explicitFamilies
        : getBusRecordableProfileFamilies(normalizedProfile);
    let source = explicitFamilies.length > 0 ? "recordableFamilies" : "profile";

    if (typeof families === "undefined") {
        return createDecision(false, "unsupported-recordable-profile", {
            mode,
            profile: normalizedProfile,
            family,
            recordableFamilies: null,
            source
        });
    }

    if (families == null) {
        return createDecision(true, null, {
            mode,
            profile: normalizedProfile,
            family,
            recordableFamilies: null,
            source
        });
    }

    if (family == null) {
        return createDecision(false, "missing-family", {
            mode,
            profile: normalizedProfile,
            family,
            recordableFamilies: families,
            source
        });
    }

    if (!families.includes(family)) {
        return createDecision(false, "family-not-recordable", {
            mode,
            profile: normalizedProfile,
            family,
            recordableFamilies: families,
            source
        });
    }

    return createDecision(true, null, {
        mode,
        profile: normalizedProfile,
        family,
        recordableFamilies: families,
        source
    });
}
