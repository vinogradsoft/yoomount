export const VISUAL_RUNTIME_PROFILES = Object.freeze({
    DOM_BOUND: "dom-bound",
    ALWAYS_ACTIVE: "always-active",
    TAB_ACTIVE: "tab-active",
    PANEL_DOCKED: "panel-docked",
    POPUP_EPHEMERAL: "popup-ephemeral"
});

const DEFAULT_VISUAL_RUNTIME_PROFILE = VISUAL_RUNTIME_PROFILES.DOM_BOUND;

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeVisualRuntimeProfile(profile = null) {
    let resolved = resolveString(profile);
    switch (resolved) {
        case VISUAL_RUNTIME_PROFILES.ALWAYS_ACTIVE:
        case VISUAL_RUNTIME_PROFILES.TAB_ACTIVE:
        case VISUAL_RUNTIME_PROFILES.PANEL_DOCKED:
        case VISUAL_RUNTIME_PROFILES.POPUP_EPHEMERAL:
        case VISUAL_RUNTIME_PROFILES.DOM_BOUND:
            return resolved;
        default:
            return null;
    }
}

export function normalizeSupportedVisualRuntimeProfiles(profiles = null) {
    let values = Array.isArray(profiles) ? profiles : [];
    let normalized = [];
    let seen = new Set();

    for (let i = 0; i < values.length; i++) {
        let profile = normalizeVisualRuntimeProfile(values[i]);
        if (profile == null || seen.has(profile)) {
            continue;
        }

        seen.add(profile);
        normalized.push(profile);
    }

    return normalized;
}

export function resolveDefinitionSupportedVisualRuntimeProfiles(definition = null) {
    let runtime = definition != null && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime
        : null;
    return normalizeSupportedVisualRuntimeProfiles(runtime != null ? runtime.supportedProfiles : null);
}

export function resolveDefinitionDefaultVisualRuntimeProfile(definition = null) {
    let runtime = definition != null && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime
        : null;
    let defaultProfile = normalizeVisualRuntimeProfile(runtime != null ? runtime.defaultProfile : null);
    let supportedProfiles = resolveDefinitionSupportedVisualRuntimeProfiles(definition);

    if (defaultProfile != null && (supportedProfiles.length === 0 || supportedProfiles.includes(defaultProfile))) {
        return defaultProfile;
    }

    if (supportedProfiles.length > 0) {
        return supportedProfiles[0];
    }

    return DEFAULT_VISUAL_RUNTIME_PROFILE;
}

export function resolveVisualRuntimeProfile(definition = null, {
    requiredProfile = null,
    configuredProfile = null,
    runtimeProfile = null
} = {}) {
    let supportedProfiles = resolveDefinitionSupportedVisualRuntimeProfiles(definition);
    let candidates = [
        normalizeVisualRuntimeProfile(requiredProfile),
        normalizeVisualRuntimeProfile(configuredProfile),
        normalizeVisualRuntimeProfile(runtimeProfile)
    ];

    for (let i = 0; i < candidates.length; i++) {
        let candidate = candidates[i];
        if (candidate == null) {
            continue;
        }

        if (supportedProfiles.length === 0 || supportedProfiles.includes(candidate)) {
            return candidate;
        }
    }

    return resolveDefinitionDefaultVisualRuntimeProfile(definition);
}

export function evaluateVisualRuntimeProfile(profile = null, {
    visible = false,
    inserted = false
} = {}) {
    let normalizedProfile = normalizeVisualRuntimeProfile(profile) || DEFAULT_VISUAL_RUNTIME_PROFILE;

    switch (normalizedProfile) {
        case VISUAL_RUNTIME_PROFILES.ALWAYS_ACTIVE:
            return {
                accept: true,
                subscribe: true
            };
        case VISUAL_RUNTIME_PROFILES.PANEL_DOCKED:
            return {
                accept: inserted === true,
                subscribe: inserted === true
            };
        case VISUAL_RUNTIME_PROFILES.TAB_ACTIVE:
        case VISUAL_RUNTIME_PROFILES.POPUP_EPHEMERAL:
        case VISUAL_RUNTIME_PROFILES.DOM_BOUND:
        default:
            return {
                accept: inserted === true && visible === true,
                subscribe: inserted === true && visible === true
            };
    }
}

export function createVisualRuntimeProfileDescriptor(definition = null, {
    requiredProfile = null,
    configuredProfile = null,
    runtimeProfile = null
} = {}) {
    let supportedProfiles = resolveDefinitionSupportedVisualRuntimeProfiles(definition);
    let defaultProfile = resolveDefinitionDefaultVisualRuntimeProfile(definition);
    let activeProfile = resolveVisualRuntimeProfile(definition, {
        requiredProfile: requiredProfile,
        configuredProfile: configuredProfile,
        runtimeProfile: runtimeProfile
    });

    return {
        profile: activeProfile,
        defaultProfile: defaultProfile,
        supportedProfiles: supportedProfiles
    };
}
