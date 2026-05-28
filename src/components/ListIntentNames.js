import {createJobMessage} from "../bus/BusJobMessage";

export const LIST_SELECT_ITEM = "LIST_SELECT_ITEM";
export const LIST_MOVE_ITEM = "LIST_MOVE_ITEM";
export const LIST_UPDATE_ITEM = "LIST_UPDATE_ITEM";

export const LIST_INTENT_FAMILY = "command";
export const LIST_INTENT_ROOM = null;
export const LIST_INTENT_SEMANTIC = "semantic";

function createListIntentDescriptor() {
    return Object.freeze({
        family: LIST_INTENT_FAMILY,
        semantic: LIST_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const LIST_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [LIST_SELECT_ITEM]: createListIntentDescriptor(),
    [LIST_MOVE_ITEM]: createListIntentDescriptor(),
    [LIST_UPDATE_ITEM]: createListIntentDescriptor()
});

export const LIST_INTENTS = Object.freeze({
    SELECT_ITEM: LIST_SELECT_ITEM,
    MOVE_ITEM: LIST_MOVE_ITEM,
    UPDATE_ITEM: LIST_UPDATE_ITEM
});

export function resolveListIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(LIST_INTENT_MESSAGE_DESCRIPTORS, name)
        ? LIST_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createListIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveListIntentDescriptor(name) || {};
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
