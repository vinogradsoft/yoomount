import {createJobMessage} from "../bus/BusJobMessage";

export const SPLIT_PANE_RESIZE = "SPLIT_PANE_RESIZE";
export const SPLIT_PANE_SET_ORIENTATION = "SPLIT_PANE_SET_ORIENTATION";
export const SPLIT_PANE_INSERT_PANE = "SPLIT_PANE_INSERT_PANE";
export const SPLIT_PANE_REMOVE_PANE = "SPLIT_PANE_REMOVE_PANE";
export const SPLIT_PANE_SET_PANE_VISIBILITY = "SPLIT_PANE_SET_PANE_VISIBILITY";

export const SPLIT_PANE_INTENT_FAMILY = "command";
export const SPLIT_PANE_INTENT_ROOM = null;
export const SPLIT_PANE_INTENT_SEMANTIC = "semantic";

function createSplitPaneIntentDescriptor() {
    return Object.freeze({
        family: SPLIT_PANE_INTENT_FAMILY,
        semantic: SPLIT_PANE_INTENT_SEMANTIC,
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

export const SPLIT_PANE_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [SPLIT_PANE_RESIZE]: createSplitPaneIntentDescriptor(),
    [SPLIT_PANE_SET_ORIENTATION]: createSplitPaneIntentDescriptor(),
    [SPLIT_PANE_INSERT_PANE]: createSplitPaneIntentDescriptor(),
    [SPLIT_PANE_REMOVE_PANE]: createSplitPaneIntentDescriptor(),
    [SPLIT_PANE_SET_PANE_VISIBILITY]: createSplitPaneIntentDescriptor()
});

export const SPLIT_PANE_INTENTS = Object.freeze({
    RESIZE: SPLIT_PANE_RESIZE,
    SET_ORIENTATION: SPLIT_PANE_SET_ORIENTATION,
    INSERT_PANE: SPLIT_PANE_INSERT_PANE,
    REMOVE_PANE: SPLIT_PANE_REMOVE_PANE,
    SET_PANE_VISIBILITY: SPLIT_PANE_SET_PANE_VISIBILITY
});

export function resolveSplitPaneIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(SPLIT_PANE_INTENT_MESSAGE_DESCRIPTORS, name)
        ? SPLIT_PANE_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function enrichSplitPaneIntentDescriptor(name = null, descriptor = null) {
    let canonical = resolveSplitPaneIntentDescriptor(name);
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

export function createSplitPaneIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveSplitPaneIntentDescriptor(name) || {};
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
