import {createJobMessage} from "../bus/BusJobMessage";

export const MODAL_DIALOG_OPEN = "MODAL_DIALOG_OPEN";
export const MODAL_DIALOG_CLOSE = "MODAL_DIALOG_CLOSE";
export const MODAL_DIALOG_SET_CONTENT = "MODAL_DIALOG_SET_CONTENT";
export const MODAL_DIALOG_SELECT_CONTENT = "MODAL_DIALOG_SELECT_CONTENT";
export const MODAL_DIALOG_TRIGGER_ACTION = "MODAL_DIALOG_TRIGGER_ACTION";

export const MODAL_DIALOG_INTENT_FAMILY = "command";
export const MODAL_DIALOG_INTENT_ROOM = null;
export const MODAL_DIALOG_INTENT_SEMANTIC = "semantic";

function createModalDialogIntentDescriptor() {
    return Object.freeze({
        family: MODAL_DIALOG_INTENT_FAMILY,
        semantic: MODAL_DIALOG_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const MODAL_DIALOG_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [MODAL_DIALOG_OPEN]: createModalDialogIntentDescriptor(),
    [MODAL_DIALOG_CLOSE]: createModalDialogIntentDescriptor(),
    [MODAL_DIALOG_SET_CONTENT]: createModalDialogIntentDescriptor(),
    [MODAL_DIALOG_SELECT_CONTENT]: createModalDialogIntentDescriptor(),
    [MODAL_DIALOG_TRIGGER_ACTION]: createModalDialogIntentDescriptor()
});

export const MODAL_DIALOG_INTENTS = Object.freeze({
    OPEN: MODAL_DIALOG_OPEN,
    CLOSE: MODAL_DIALOG_CLOSE,
    SET_CONTENT: MODAL_DIALOG_SET_CONTENT,
    SELECT_CONTENT: MODAL_DIALOG_SELECT_CONTENT,
    TRIGGER_ACTION: MODAL_DIALOG_TRIGGER_ACTION
});

export function resolveModalDialogIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(MODAL_DIALOG_INTENT_MESSAGE_DESCRIPTORS, name)
        ? MODAL_DIALOG_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createModalDialogIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveModalDialogIntentDescriptor(name) || {};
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
