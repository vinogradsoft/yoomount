export const WORKSPACE_OPEN_CONTEXT = 'WORKSPACE_OPEN_CONTEXT';
export const WORKSPACE_SELECT_CONTEXT = 'WORKSPACE_SELECT_CONTEXT';
export const WORKSPACE_CLOSE_CONTEXT = 'WORKSPACE_CLOSE_CONTEXT';
export const WORKSPACE_CLOSE_ACTIVE_CONTEXT = 'WORKSPACE_CLOSE_ACTIVE_CONTEXT';
export const WORKSPACE_SET_ACTIVE_VIEW = 'WORKSPACE_SET_ACTIVE_VIEW';

export const WORKSPACE_INTENT_FAMILY = "command";
export const WORKSPACE_HOST_ROOM = "workspace.host";
export const WORKSPACE_INTENT_SEMANTIC = "semantic";

function createWorkspaceIntentDescriptor() {
    return Object.freeze({
        family: WORKSPACE_INTENT_FAMILY,
        room: WORKSPACE_HOST_ROOM,
        semantic: WORKSPACE_INTENT_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

export const WORKSPACE_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [WORKSPACE_OPEN_CONTEXT]: createWorkspaceIntentDescriptor(),
    [WORKSPACE_SELECT_CONTEXT]: createWorkspaceIntentDescriptor(),
    [WORKSPACE_CLOSE_CONTEXT]: createWorkspaceIntentDescriptor(),
    [WORKSPACE_CLOSE_ACTIVE_CONTEXT]: createWorkspaceIntentDescriptor(),
    [WORKSPACE_SET_ACTIVE_VIEW]: createWorkspaceIntentDescriptor()
});

export const WORKSPACE_INTENTS = Object.freeze({
    OPEN_CONTEXT: WORKSPACE_OPEN_CONTEXT,
    SELECT_CONTEXT: WORKSPACE_SELECT_CONTEXT,
    CLOSE_CONTEXT: WORKSPACE_CLOSE_CONTEXT,
    CLOSE_ACTIVE_CONTEXT: WORKSPACE_CLOSE_ACTIVE_CONTEXT,
    SET_ACTIVE_VIEW: WORKSPACE_SET_ACTIVE_VIEW
});

export function resolveWorkspaceIntentDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(WORKSPACE_INTENT_MESSAGE_DESCRIPTORS, name)
        ? WORKSPACE_INTENT_MESSAGE_DESCRIPTORS[name]
        : null;
}
