import {createJobMessage} from "../bus/BusJobMessage";

export const EDITOR_UNDO_CAPTURE_SNAPSHOT = "EDITOR_UNDO_CAPTURE_SNAPSHOT";
export const EDITOR_UNDO_UNDO = "EDITOR_UNDO_UNDO";
export const EDITOR_UNDO_REDO = "EDITOR_UNDO_REDO";

export const EDITOR_UNDO_SNAPSHOT_CAPTURED = "EDITOR_UNDO_SNAPSHOT_CAPTURED";
export const EDITOR_UNDO_UNDO_APPLIED = "EDITOR_UNDO_UNDO_APPLIED";
export const EDITOR_UNDO_REDO_APPLIED = "EDITOR_UNDO_REDO_APPLIED";

export const EDITOR_UNDO_COMMAND_FAMILY = "command";
export const EDITOR_UNDO_FACT_FAMILY = "fact";
export const EDITOR_UNDO_MESSAGE_SEMANTIC = "semantic";

function createEditorUndoCommandDescriptor() {
    return Object.freeze({
        family: EDITOR_UNDO_COMMAND_FAMILY,
        semantic: EDITOR_UNDO_MESSAGE_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

function createEditorUndoFactDescriptor() {
    return Object.freeze({
        family: EDITOR_UNDO_FACT_FAMILY,
        semantic: EDITOR_UNDO_MESSAGE_SEMANTIC,
        transient: false
    });
}

export const EDITOR_UNDO_MESSAGE_DESCRIPTORS = Object.freeze({
    [EDITOR_UNDO_CAPTURE_SNAPSHOT]: createEditorUndoCommandDescriptor(),
    [EDITOR_UNDO_UNDO]: createEditorUndoCommandDescriptor(),
    [EDITOR_UNDO_REDO]: createEditorUndoCommandDescriptor(),
    [EDITOR_UNDO_SNAPSHOT_CAPTURED]: createEditorUndoFactDescriptor(),
    [EDITOR_UNDO_UNDO_APPLIED]: createEditorUndoFactDescriptor(),
    [EDITOR_UNDO_REDO_APPLIED]: createEditorUndoFactDescriptor()
});

export const EDITOR_UNDO_INTENTS = Object.freeze({
    CAPTURE_SNAPSHOT: EDITOR_UNDO_CAPTURE_SNAPSHOT,
    UNDO: EDITOR_UNDO_UNDO,
    REDO: EDITOR_UNDO_REDO
});

export const EDITOR_UNDO_FACTS = Object.freeze({
    SNAPSHOT_CAPTURED: EDITOR_UNDO_SNAPSHOT_CAPTURED,
    UNDO_APPLIED: EDITOR_UNDO_UNDO_APPLIED,
    REDO_APPLIED: EDITOR_UNDO_REDO_APPLIED
});

export function resolveEditorUndoMessageDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(EDITOR_UNDO_MESSAGE_DESCRIPTORS, name)
        ? EDITOR_UNDO_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createEditorUndoJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveEditorUndoMessageDescriptor(name) || {};
    let semantic = typeof options.semantic === "string"
        ? options.semantic
        : descriptor.semantic;
    let transient = typeof options.transient === "boolean"
        ? options.transient
        : descriptor.transient;
    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: descriptor.room,
        semantic: semantic,
        transient: transient,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
