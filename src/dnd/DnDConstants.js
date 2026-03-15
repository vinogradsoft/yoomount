export const DND_EFFECTS = Object.freeze({
    NONE: 'none',
    COPY: 'copy',
    MOVE: 'move',
    LINK: 'link'
});

export const DND_SESSION_STATES = Object.freeze({
    IDLE: 'idle',
    DRAGGING: 'dragging',
    OVER: 'over',
    DROPPED: 'dropped',
    CANCELLED: 'cancelled'
});

export const DND_EVENT_TYPES = Object.freeze({
    SESSION_STARTED: 'SESSION_STARTED',
    TARGET_ENTERED: 'TARGET_ENTERED',
    TARGET_LEFT: 'TARGET_LEFT',
    DROP_COMPLETED: 'DROP_COMPLETED',
    SESSION_CANCELLED: 'SESSION_CANCELLED'
});

export const DND_CONTENT_TYPES = Object.freeze({
    PLUGIN_SLOT: 'plugin-slot',
    TAB_CONTEXT: 'tab-context',
    INSTRUMENT_TOOL: 'instrument-tool'
});
