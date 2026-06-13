import {createJobMessage} from "../bus/BusJobMessage";

export const SLIDER_SET_VALUE = "SLIDER_SET_VALUE";
export const SLIDER_SET_STATE = "SLIDER_SET_STATE";

export const SLIDER_INTENT_FAMILY = "command";
export const SLIDER_INTENT_ROOM = null;
export const SLIDER_INTENT_SEMANTIC = "semantic";

function createSliderIntentDescriptor() {
    return Object.freeze({
        family: SLIDER_INTENT_FAMILY,
        semantic: SLIDER_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const SLIDER_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [SLIDER_SET_VALUE]: createSliderIntentDescriptor(),
    [SLIDER_SET_STATE]: createSliderIntentDescriptor()
});

export const SLIDER_INTENTS = Object.freeze({
    SET_VALUE: SLIDER_SET_VALUE,
    SET_STATE: SLIDER_SET_STATE
});

export function resolveSliderIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(SLIDER_INTENT_MESSAGE_DESCRIPTORS, name)
        ? SLIDER_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createSliderIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveSliderIntentDescriptor(name) || {};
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
