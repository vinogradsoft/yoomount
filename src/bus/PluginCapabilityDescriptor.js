function cloneValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneValue(value[key]);
        }
        return result;
    }

    return value;
}

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

function normalizeStringList(values) {
    if (!Array.isArray(values)) {
        return [];
    }

    let normalized = [];
    for (let i = 0; i < values.length; i++) {
        let value = resolveString(values[i]);
        if (value != null && normalized.indexOf(value) === -1) {
            normalized.push(value);
        }
    }

    return normalized;
}

function resolveManifest(definition = null) {
    return definition != null && definition.manifest != null && typeof definition.manifest === "object"
        ? definition.manifest
        : null;
}

function normalizeCapabilityDeclaration(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let name = resolveString(input.name);
    let scope = resolveString(input.scope);
    let actions = normalizeStringList(input.actions);

    if (name == null || scope == null || actions.length === 0) {
        return null;
    }

    let room = resolveString(input.room);
    return room != null
        ? {
            name: name,
            scope: scope,
            actions: actions,
            room: room
        }
        : {
            name: name,
            scope: scope,
            actions: actions
        };
}

function normalizeCapabilityRef(input = null) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let name = resolveString(input.name);
    let scope = resolveString(input.scope);
    if (name == null || scope == null) {
        return null;
    }

    return {
        name: name,
        scope: scope
    };
}

export function resolveDeclaredCapabilities(definition = null) {
    let manifest = resolveManifest(definition);
    let values = Array.isArray(manifest != null ? manifest.capabilities : null)
        ? manifest.capabilities
        : [];
    let normalized = [];

    for (let i = 0; i < values.length; i++) {
        let descriptor = normalizeCapabilityDeclaration(values[i]);
        if (descriptor != null) {
            normalized.push(cloneValue(descriptor));
        }
    }

    return normalized;
}

export function resolveRequiredCapabilities(definition = null) {
    let manifest = resolveManifest(definition);
    let requires = manifest != null && manifest.requires != null && typeof manifest.requires === "object"
        ? manifest.requires
        : {};
    let values = Array.isArray(requires.capabilities)
        ? requires.capabilities
        : [];
    let normalized = [];

    for (let i = 0; i < values.length; i++) {
        let descriptor = normalizeCapabilityRef(values[i]);
        if (descriptor != null) {
            normalized.push(descriptor);
        }
    }

    return normalized;
}

export function resolveOptionalCapabilities(definition = null) {
    let manifest = resolveManifest(definition);
    let requires = manifest != null && manifest.requires != null && typeof manifest.requires === "object"
        ? manifest.requires
        : {};
    let values = Array.isArray(requires.optionalCapabilities)
        ? requires.optionalCapabilities
        : [];
    let normalized = [];

    for (let i = 0; i < values.length; i++) {
        let descriptor = normalizeCapabilityRef(values[i]);
        if (descriptor != null) {
            normalized.push(descriptor);
        }
    }

    return normalized;
}
