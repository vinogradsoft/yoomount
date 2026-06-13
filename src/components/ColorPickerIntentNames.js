import {createJobMessage} from "../bus/BusJobMessage";

export const COLOR_PICKER_SET_VALUE = "COLOR_PICKER_SET_VALUE";
export const COLOR_PICKER_SET_STATE = "COLOR_PICKER_SET_STATE";

export const COLOR_PICKER_INTENT_FAMILY = "command";
export const COLOR_PICKER_INTENT_ROOM = null;
export const COLOR_PICKER_INTENT_SEMANTIC = "semantic";

function createColorPickerIntentDescriptor() {
    return Object.freeze({
        family: COLOR_PICKER_INTENT_FAMILY,
        semantic: COLOR_PICKER_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const COLOR_PICKER_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [COLOR_PICKER_SET_VALUE]: createColorPickerIntentDescriptor(),
    [COLOR_PICKER_SET_STATE]: createColorPickerIntentDescriptor()
});

export const COLOR_PICKER_INTENTS = Object.freeze({
    SET_VALUE: COLOR_PICKER_SET_VALUE,
    SET_STATE: COLOR_PICKER_SET_STATE
});

export function resolveColorPickerIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(COLOR_PICKER_INTENT_MESSAGE_DESCRIPTORS, name)
        ? COLOR_PICKER_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createColorPickerIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveColorPickerIntentDescriptor(name) || {};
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
