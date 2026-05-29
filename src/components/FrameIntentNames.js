import {createJobMessage} from "../bus/BusJobMessage";

export const FRAME_BEGIN_OPERATION_NOTICE = "FRAME_BEGIN_OPERATION_NOTICE";
export const FRAME_END_OPERATION_NOTICE = "FRAME_END_OPERATION_NOTICE";
export const FRAME_CLEAR_OPERATION_NOTICES = "FRAME_CLEAR_OPERATION_NOTICES";

export const FRAME_INTENT_FAMILY = "command";
export const FRAME_INTENT_ROOM = null;
export const FRAME_INTENT_SEMANTIC = "transient";

function createFrameIntentDescriptor() {
    return Object.freeze({
        family: FRAME_INTENT_FAMILY,
        semantic: FRAME_INTENT_SEMANTIC,
        transient: true,
        recordable: false,
        replayable: false
    });
}

export const FRAME_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [FRAME_BEGIN_OPERATION_NOTICE]: createFrameIntentDescriptor(),
    [FRAME_END_OPERATION_NOTICE]: createFrameIntentDescriptor(),
    [FRAME_CLEAR_OPERATION_NOTICES]: createFrameIntentDescriptor()
});

export const FRAME_INTENTS = Object.freeze({
    BEGIN_OPERATION_NOTICE: FRAME_BEGIN_OPERATION_NOTICE,
    END_OPERATION_NOTICE: FRAME_END_OPERATION_NOTICE,
    CLEAR_OPERATION_NOTICES: FRAME_CLEAR_OPERATION_NOTICES
});

export function resolveFrameIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(FRAME_INTENT_MESSAGE_DESCRIPTORS, name)
        ? FRAME_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createFrameIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveFrameIntentDescriptor(name) || {};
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
