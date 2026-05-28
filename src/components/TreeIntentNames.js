import {createJobMessage} from "../bus/BusJobMessage";

export const TREE_SELECT_NODE = "TREE_SELECT_NODE";
export const TREE_TOGGLE_NODE = "TREE_TOGGLE_NODE";
export const TREE_UPDATE_NODE = "TREE_UPDATE_NODE";

export const TREE_INTENT_FAMILY = "command";
export const TREE_INTENT_ROOM = null;
export const TREE_INTENT_SEMANTIC = "semantic";

function createTreeIntentDescriptor() {
    return Object.freeze({
        family: TREE_INTENT_FAMILY,
        semantic: TREE_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const TREE_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [TREE_SELECT_NODE]: createTreeIntentDescriptor(),
    [TREE_TOGGLE_NODE]: createTreeIntentDescriptor(),
    [TREE_UPDATE_NODE]: createTreeIntentDescriptor()
});

export const TREE_INTENTS = Object.freeze({
    SELECT_NODE: TREE_SELECT_NODE,
    TOGGLE_NODE: TREE_TOGGLE_NODE,
    UPDATE_NODE: TREE_UPDATE_NODE
});

export function resolveTreeIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(TREE_INTENT_MESSAGE_DESCRIPTORS, name)
        ? TREE_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createTreeIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveTreeIntentDescriptor(name) || {};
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
