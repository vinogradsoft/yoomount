import {createJobMessage} from "../bus/BusJobMessage";

export const HTML_SURFACE_SELECT_NODE = "HTML_SURFACE_SELECT_NODE";
export const HTML_SURFACE_CLEAR_SELECTION = "HTML_SURFACE_CLEAR_SELECTION";
export const HTML_SURFACE_PATCH_NODE_ATTRIBUTES = "HTML_SURFACE_PATCH_NODE_ATTRIBUTES";
export const HTML_SURFACE_SELECTION_CHANGED = "HTML_SURFACE_SELECTION_CHANGED";

export const HTML_SURFACE_COMMAND_FAMILY = "command";
export const HTML_SURFACE_FACT_FAMILY = "fact";
export const HTML_SURFACE_MESSAGE_SEMANTIC = "semantic";

function createHtmlSurfaceCommandDescriptor() {
    return Object.freeze({
        family: HTML_SURFACE_COMMAND_FAMILY,
        semantic: HTML_SURFACE_MESSAGE_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

function createHtmlSurfaceFactDescriptor() {
    return Object.freeze({
        family: HTML_SURFACE_FACT_FAMILY,
        semantic: HTML_SURFACE_MESSAGE_SEMANTIC,
        transient: false
    });
}

export const HTML_SURFACE_COMMAND_MESSAGE_DESCRIPTORS = Object.freeze({
    [HTML_SURFACE_SELECT_NODE]: createHtmlSurfaceCommandDescriptor(),
    [HTML_SURFACE_CLEAR_SELECTION]: createHtmlSurfaceCommandDescriptor(),
    [HTML_SURFACE_PATCH_NODE_ATTRIBUTES]: createHtmlSurfaceCommandDescriptor()
});

export const HTML_SURFACE_FACT_MESSAGE_DESCRIPTORS = Object.freeze({
    [HTML_SURFACE_SELECTION_CHANGED]: createHtmlSurfaceFactDescriptor()
});

export const HTML_SURFACE_MESSAGE_DESCRIPTORS = Object.freeze({
    ...HTML_SURFACE_COMMAND_MESSAGE_DESCRIPTORS,
    ...HTML_SURFACE_FACT_MESSAGE_DESCRIPTORS
});

export const HTML_SURFACE_COMMANDS = Object.freeze({
    SELECT_NODE: HTML_SURFACE_SELECT_NODE,
    CLEAR_SELECTION: HTML_SURFACE_CLEAR_SELECTION,
    PATCH_NODE_ATTRIBUTES: HTML_SURFACE_PATCH_NODE_ATTRIBUTES
});

export const HTML_SURFACE_FACTS = Object.freeze({
    SELECTION_CHANGED: HTML_SURFACE_SELECTION_CHANGED
});

export function resolveHtmlSurfaceCommandDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(HTML_SURFACE_COMMAND_MESSAGE_DESCRIPTORS, name)
        ? HTML_SURFACE_COMMAND_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function resolveHtmlSurfaceFactDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(HTML_SURFACE_FACT_MESSAGE_DESCRIPTORS, name)
        ? HTML_SURFACE_FACT_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function resolveHtmlSurfaceMessageDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(HTML_SURFACE_MESSAGE_DESCRIPTORS, name)
        ? HTML_SURFACE_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createHtmlSurfaceCommandJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveHtmlSurfaceCommandDescriptor(name) || {};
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

export function createHtmlSurfaceFactJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveHtmlSurfaceFactDescriptor(name) || {};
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
