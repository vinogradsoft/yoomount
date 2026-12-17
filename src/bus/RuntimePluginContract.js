import {
    normalizeTransportMessageDescriptors,
    resolveTransportMessageScope,
    TRANSPORT_MESSAGE_SCOPES
} from "./TransportMessageDescriptor";

export function cloneRuntimeContractValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneRuntimeContractValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneRuntimeContractValue(value[key]);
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

function applyDefaultRoom(descriptor = {}, room = null) {
    let defaultRoom = resolveString(room);
    let scope = resolveTransportMessageScope(descriptor);

    if (Object.prototype.hasOwnProperty.call(descriptor, "room")) {
        return descriptor;
    }

    if (scope === TRANSPORT_MESSAGE_SCOPES.GLOBAL) {
        return descriptor;
    }

    if (defaultRoom == null) {
        return descriptor;
    }

    return {
        ...descriptor,
        room: defaultRoom
    };
}

function normalizeTransportSection(input = null, room = null, options = {}) {
    return normalizeTransportMessageDescriptors(input, {
        defaultScope: options.defaultScope,
        applyDescriptor(descriptor) {
            return applyDefaultRoom(descriptor, room);
        }
    });
}

export function acceptsRuntimeCommand(accept, name, room = null) {
    const descriptor = accept?.[name];
    return descriptor?.family === "command" && (descriptor.room || null) === room;
}

export function normalizeRuntimeTransportDescriptors(input = null, {
    room = null
} = {}) {
    if (input == null || typeof input !== "object") {
        return null;
    }

    return {
        accept: normalizeTransportSection(input.accept, room),
        publish: normalizeTransportSection(input.publish, room),
        subscribe: normalizeTransportSection(input.subscribe, room, {
            defaultScope: TRANSPORT_MESSAGE_SCOPES.EXACT
        })
    };
}

export function normalizeRuntimeCapabilityDeclarations(input = null, {
    room = null
} = {}) {
    if (!Array.isArray(input)) {
        return null;
    }

    let declarations = [];
    for (let i = 0; i < input.length; i++) {
        let declaration = input[i];
        if (declaration == null || typeof declaration !== "object") {
            continue;
        }
        declarations.push(applyDefaultRoom(cloneRuntimeContractValue(declaration), room));
    }

    return declarations;
}
