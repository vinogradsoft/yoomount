import {createJobMessage} from "../bus/BusJobMessage";

export const PROGRESS_BAR_SET_VALUE = "PROGRESS_BAR_SET_VALUE";
export const PROGRESS_BAR_SET_INDETERMINATE = "PROGRESS_BAR_SET_INDETERMINATE";
export const PROGRESS_BAR_SET_STATE = "PROGRESS_BAR_SET_STATE";

export const PROGRESS_BAR_INTENT_FAMILY = "command";
export const PROGRESS_BAR_INTENT_ROOM = null;
export const PROGRESS_BAR_INTENT_SEMANTIC = "semantic";

function createProgressBarIntentDescriptor() {
    return Object.freeze({
        family: PROGRESS_BAR_INTENT_FAMILY,
        semantic: PROGRESS_BAR_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const PROGRESS_BAR_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [PROGRESS_BAR_SET_VALUE]: createProgressBarIntentDescriptor(),
    [PROGRESS_BAR_SET_INDETERMINATE]: createProgressBarIntentDescriptor(),
    [PROGRESS_BAR_SET_STATE]: createProgressBarIntentDescriptor()
});

export const PROGRESS_BAR_INTENTS = Object.freeze({
    SET_VALUE: PROGRESS_BAR_SET_VALUE,
    SET_INDETERMINATE: PROGRESS_BAR_SET_INDETERMINATE,
    SET_STATE: PROGRESS_BAR_SET_STATE
});

export function resolveProgressBarIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(PROGRESS_BAR_INTENT_MESSAGE_DESCRIPTORS, name)
        ? PROGRESS_BAR_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createProgressBarIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveProgressBarIntentDescriptor(name) || {};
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
