export const TABBED_PANE_SELECT_TAB = 'TABBED_PANE_SELECT_TAB';
export const TABBED_PANE_CLOSE_TAB = 'TABBED_PANE_CLOSE_TAB';
export const TABBED_PANE_MOVE_TAB = 'TABBED_PANE_MOVE_TAB';
export const TABBED_PANE_UPDATE_TAB = 'TABBED_PANE_UPDATE_TAB';

export const TABBED_PANE_INTENT_FAMILY = "command";
export const TABBED_PANE_INTENT_ROOM = "workspace.host";

export const TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS = Object.freeze({
    [TABBED_PANE_SELECT_TAB]: Object.freeze({
        family: TABBED_PANE_INTENT_FAMILY,
        room: TABBED_PANE_INTENT_ROOM
    }),
    [TABBED_PANE_CLOSE_TAB]: Object.freeze({
        family: TABBED_PANE_INTENT_FAMILY,
        room: TABBED_PANE_INTENT_ROOM
    }),
    [TABBED_PANE_MOVE_TAB]: Object.freeze({
        family: TABBED_PANE_INTENT_FAMILY,
        room: TABBED_PANE_INTENT_ROOM
    }),
    [TABBED_PANE_UPDATE_TAB]: Object.freeze({
        family: TABBED_PANE_INTENT_FAMILY,
        room: TABBED_PANE_INTENT_ROOM
    })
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
