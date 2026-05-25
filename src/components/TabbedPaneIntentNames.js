import {createJobMessage} from "../bus/BusJobMessage";

export const TABBED_PANE_SELECT_TAB = 'TABBED_PANE_SELECT_TAB';
export const TABBED_PANE_CLOSE_TAB = 'TABBED_PANE_CLOSE_TAB';
export const TABBED_PANE_MOVE_TAB = 'TABBED_PANE_MOVE_TAB';
export const TABBED_PANE_UPDATE_TAB = 'TABBED_PANE_UPDATE_TAB';

export const TABBED_PANE_INTENT_FAMILY = "command";
export const TABBED_PANE_INTENT_ROOM = null;
export const TABBED_PANE_INTENT_SEMANTIC = "semantic";

function createTabbedPaneIntentDescriptor() {
    return Object.freeze({
        family: TABBED_PANE_INTENT_FAMILY,
        semantic: TABBED_PANE_INTENT_SEMANTIC,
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

export const TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [TABBED_PANE_SELECT_TAB]: createTabbedPaneIntentDescriptor(),
    [TABBED_PANE_CLOSE_TAB]: createTabbedPaneIntentDescriptor(),
    [TABBED_PANE_MOVE_TAB]: createTabbedPaneIntentDescriptor(),
    [TABBED_PANE_UPDATE_TAB]: createTabbedPaneIntentDescriptor()
});

export const TABBED_PANE_INTENTS = Object.freeze({
    SELECT_TAB: TABBED_PANE_SELECT_TAB,
    CLOSE_TAB: TABBED_PANE_CLOSE_TAB,
    MOVE_TAB: TABBED_PANE_MOVE_TAB,
    UPDATE_TAB: TABBED_PANE_UPDATE_TAB
});

export function resolveTabbedPaneIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS, name)
        ? TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function enrichTabbedPaneIntentDescriptor(name = null, descriptor = null) {
    let canonical = resolveTabbedPaneIntentDescriptor(name);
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

function enrichDescriptorMap(map = null) {
    if (map == null || typeof map !== "object" || Array.isArray(map)) {
        return {};
    }

    let result = {};
    for (let name of Object.getOwnPropertyNames(map)) {
        result[name] = enrichTabbedPaneIntentDescriptor(name, map[name]);
    }
    return result;
}

export function enrichTabbedPaneIntentTransportDescriptors(transport = null) {
    let source = transport != null && typeof transport === "object" && !Array.isArray(transport)
        ? transport
        : {};

    return {
        accept: enrichDescriptorMap(source.accept),
        publish: source.publish != null ? cloneValue(source.publish) : {},
        subscribe: source.subscribe != null ? cloneValue(source.subscribe) : {}
    };
}

export function createTabbedPaneIntentJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveTabbedPaneIntentDescriptor(name) || {};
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
