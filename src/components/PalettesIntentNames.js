import {createJobMessage} from "../bus/BusJobMessage";

export const PALETTES_MOVE_SLOT = "PALETTES_MOVE_SLOT";
export const PALETTES_TRANSFER_SLOT = "PALETTES_TRANSFER_SLOT";
export const PALETTES_SELECT_SLOT = "PALETTES_SELECT_SLOT";
export const PALETTES_TOGGLE_SLOT_SELECTION = "PALETTES_TOGGLE_SLOT_SELECTION";
export const PALETTES_SET_SIZE_MODE = "PALETTES_SET_SIZE_MODE";
export const PALETTES_RESIZE_SLOT = "PALETTES_RESIZE_SLOT";
export const PALETTES_RESIZE_PANEL = "PALETTES_RESIZE_PANEL";

export const PALETTES_INTENT_FAMILY = "command";
export const PALETTES_INTENT_ROOM = null;
export const PALETTES_INTENT_SEMANTIC = "semantic";

function createPalettesIntentDescriptor() {
    return Object.freeze({
        family: PALETTES_INTENT_FAMILY,
        semantic: PALETTES_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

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

export const PALETTES_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [PALETTES_MOVE_SLOT]: createPalettesIntentDescriptor(),
    [PALETTES_TRANSFER_SLOT]: createPalettesIntentDescriptor(),
    [PALETTES_SELECT_SLOT]: createPalettesIntentDescriptor(),
    [PALETTES_TOGGLE_SLOT_SELECTION]: createPalettesIntentDescriptor(),
    [PALETTES_SET_SIZE_MODE]: createPalettesIntentDescriptor(),
    [PALETTES_RESIZE_SLOT]: createPalettesIntentDescriptor(),
    [PALETTES_RESIZE_PANEL]: createPalettesIntentDescriptor()
});

export const PALETTES_INTENTS = Object.freeze({
    MOVE_SLOT: PALETTES_MOVE_SLOT,
    TRANSFER_SLOT: PALETTES_TRANSFER_SLOT,
    SELECT_SLOT: PALETTES_SELECT_SLOT,
    TOGGLE_SLOT_SELECTION: PALETTES_TOGGLE_SLOT_SELECTION,
    SET_SIZE_MODE: PALETTES_SET_SIZE_MODE,
    RESIZE_SLOT: PALETTES_RESIZE_SLOT,
    RESIZE_PANEL: PALETTES_RESIZE_PANEL
});

export function resolvePalettesIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(PALETTES_INTENT_MESSAGE_DESCRIPTORS, name)
        ? PALETTES_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function enrichPalettesIntentDescriptor(name = null, descriptor = null) {
    let canonical = resolvePalettesIntentDescriptor(name);
    let source = descriptor != null && typeof descriptor === "object" && !Array.isArray(descriptor)
        ? cloneValue(descriptor)
        : {};

    if (canonical == null) {
        return source;
    }

    return {
        ...cloneValue(canonical),
        ...source
    };
}

export function createPalettesIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolvePalettesIntentDescriptor(name) || {};
    let semantic = typeof options.semantic === "string"
        ? options.semantic
        : descriptor.semantic;
    let transient = typeof options.transient === "boolean"
        ? options.transient
        : descriptor.transient;

    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: typeof options.room === "string" ? options.room : descriptor.room,
        semantic: semantic,
        transient: transient,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
