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

function resolveRuntimeRoom(definition = null) {
    let runtime = definition != null && definition.runtime != null && typeof definition.runtime === "object"
        ? definition.runtime
        : null;
    let manifest = resolveManifest(definition);
    let manifestRuntime = manifest != null && manifest.runtime != null && typeof manifest.runtime === "object"
        ? manifest.runtime
        : null;

    return resolveString(runtime != null ? runtime.room : null)
        || resolveString(manifestRuntime != null ? manifestRuntime.room : null);
}

function normalizeCapabilityDeclaration(input = null, {
    room = null
} = {}) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let name = resolveString(input.name);
    let scope = resolveString(input.scope);
    let actions = normalizeStringList(input.actions);

    if (name == null || scope == null || actions.length === 0) {
        return null;
    }

    let descriptor = {
        name: name,
        scope: scope,
        actions: actions
    };
    let declaredRoom = resolveString(input.room);
    let defaultRoom = resolveString(room);

    if (declaredRoom != null) {
        descriptor.room = declaredRoom;
    } else if (!Object.prototype.hasOwnProperty.call(input, "room") && scope !== "global" && defaultRoom != null) {
        descriptor.room = defaultRoom;
    }

    return descriptor;
}

function normalizeCapabilityRef(input = null, {
    room = null
} = {}) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    let name = resolveString(input.name);
    let scope = resolveString(input.scope);
    if (name == null || scope == null) {
        return null;
    }

    let descriptor = {
        name: name,
        scope: scope
    };
    let declaredRoom = resolveString(input.room);
    let defaultRoom = resolveString(room);

    if (declaredRoom != null) {
        descriptor.room = declaredRoom;
    } else if (!Object.prototype.hasOwnProperty.call(input, "room") && scope !== "global" && defaultRoom != null) {
        descriptor.room = defaultRoom;
    }

    return descriptor;
}

export function resolveDeclaredCapabilities(definition = null) {
    let manifest = resolveManifest(definition);
    let values = Array.isArray(manifest != null ? manifest.capabilities : null)
        ? manifest.capabilities
        : [];
    let normalized = [];
    let runtimeRoom = resolveRuntimeRoom(definition);

    for (let i = 0; i < values.length; i++) {
        let descriptor = normalizeCapabilityDeclaration(values[i], {
            room: runtimeRoom
        });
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
    let runtimeRoom = resolveRuntimeRoom(definition);

    for (let i = 0; i < values.length; i++) {
        let descriptor = normalizeCapabilityRef(values[i], {
            room: runtimeRoom
        });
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
    let runtimeRoom = resolveRuntimeRoom(definition);

    for (let i = 0; i < values.length; i++) {
        let descriptor = normalizeCapabilityRef(values[i], {
            room: runtimeRoom
        });
        if (descriptor != null) {
            normalized.push(descriptor);
        }
    }

    return normalized;
}
