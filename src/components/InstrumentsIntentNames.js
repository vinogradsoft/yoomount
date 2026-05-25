import {createJobMessage} from "../bus/BusJobMessage";

export const INSTRUMENTS_SELECT_ITEM = "INSTRUMENTS_SELECT_ITEM";
export const INSTRUMENTS_MOVE_ITEM = "INSTRUMENTS_MOVE_ITEM";

export const INSTRUMENTS_INTENT_FAMILY = "command";
export const INSTRUMENTS_INTENT_ROOM = null;
export const INSTRUMENTS_INTENT_SEMANTIC = "semantic";

function createInstrumentsIntentDescriptor() {
    return Object.freeze({
        family: INSTRUMENTS_INTENT_FAMILY,
        semantic: INSTRUMENTS_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const INSTRUMENTS_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [INSTRUMENTS_SELECT_ITEM]: createInstrumentsIntentDescriptor(),
    [INSTRUMENTS_MOVE_ITEM]: createInstrumentsIntentDescriptor()
});

export const INSTRUMENTS_INTENTS = Object.freeze({
    SELECT_ITEM: INSTRUMENTS_SELECT_ITEM,
    MOVE_ITEM: INSTRUMENTS_MOVE_ITEM
});

export function resolveInstrumentsIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(INSTRUMENTS_INTENT_MESSAGE_DESCRIPTORS, name)
        ? INSTRUMENTS_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createInstrumentsIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveInstrumentsIntentDescriptor(name) || {};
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
