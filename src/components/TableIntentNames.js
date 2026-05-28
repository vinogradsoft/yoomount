import {createJobMessage} from "../bus/BusJobMessage";

export const TABLE_SELECT_CELL = "TABLE_SELECT_CELL";
export const TABLE_UPDATE_CELL = "TABLE_UPDATE_CELL";

export const TABLE_INTENT_FAMILY = "command";
export const TABLE_INTENT_ROOM = null;
export const TABLE_INTENT_SEMANTIC = "semantic";

function createTableIntentDescriptor() {
    return Object.freeze({
        family: TABLE_INTENT_FAMILY,
        semantic: TABLE_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const TABLE_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [TABLE_SELECT_CELL]: createTableIntentDescriptor(),
    [TABLE_UPDATE_CELL]: createTableIntentDescriptor()
});

export const TABLE_INTENTS = Object.freeze({
    SELECT_CELL: TABLE_SELECT_CELL,
    UPDATE_CELL: TABLE_UPDATE_CELL
});

export function resolveTableIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(TABLE_INTENT_MESSAGE_DESCRIPTORS, name)
        ? TABLE_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createTableIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveTableIntentDescriptor(name) || {};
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
