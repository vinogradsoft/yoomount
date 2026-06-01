export const DND_CAPABILITY_TYPES = Object.freeze({
    DRAGGABLE: "draggable",
    DROPZONE: "dropzone"
});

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

function resolveComponentName(component = null) {
    if (component != null && typeof component.getName === "function") {
        return resolveString(component.getName());
    }
    return null;
}

function resolveProgramName(program = null) {
    if (program != null && typeof program.getName === "function") {
        return resolveString(program.getName());
    }
    return null;
}

export function createDndDraggableCapability(component = null, program = null) {
    let resolvedProgram = program != null
        ? program
        : component != null && typeof component.getDraggableProgram === "function"
            ? component.getDraggableProgram()
            : null;
    let programName = resolveProgramName(resolvedProgram);
    if (resolvedProgram == null || programName == null) {
        return null;
    }

    let formats = typeof resolvedProgram.getDataTransferFormats === "function"
        ? normalizeStringList(resolvedProgram.getDataTransferFormats(component))
        : [];
    if (formats.length === 0) {
        formats = [programName];
    }

    return {
        type: DND_CAPABILITY_TYPES.DRAGGABLE,
        componentName: resolveComponentName(component),
        programName: programName,
        formats: formats,
        platformGhost: typeof resolvedProgram.usesPlatformGhost === "function"
            ? resolvedProgram.usesPlatformGhost(component) === true
            : true
    };
}

export function createDndDropZoneCapability(name, program = null) {
    let programName = resolveString(name);
    if (programName == null || program == null) {
        return null;
    }

    let capability = {
        type: DND_CAPABILITY_TYPES.DROPZONE,
        programName: programName,
        accepts: typeof program.getAcceptable === "function"
            ? normalizeStringList(program.getAcceptable())
            : []
    };

    let direction = typeof program.getDirection === "function"
        ? resolveString(program.getDirection())
        : null;
    if (direction != null) {
        capability.direction = direction;
    }

    let threshold = typeof program.getThreshold === "function"
        ? program.getThreshold()
        : null;
    if (Number.isFinite(threshold)) {
        capability.threshold = threshold;
    }

    return capability;
}

export function cloneDndCapabilities(capabilities = []) {
    return Array.isArray(capabilities)
        ? capabilities.map((capability) => cloneValue(capability)).filter(Boolean)
        : [];
}
