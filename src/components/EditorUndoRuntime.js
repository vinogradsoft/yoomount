function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function createRuntimeEntryId() {
    return 'undo-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8);
}

export const EDITOR_UNDO_ENTRY_TYPES = Object.freeze({
    CAPTURE: 'undo:capture',
    UNDO: 'undo:undo',
    REDO: 'undo:redo'
});

export default class EditorUndoRuntime {

    constructor({sessionId = null, documentType = null, resourceRef = null, historyRuntime = null, sessionManager = null, eventLogRuntime = null} = {}) {
        this.sessionId = null;
        this.documentType = null;
        this.resourceRef = null;
        this.historyRuntime = historyRuntime;
        this.sessionManager = sessionManager;
        this.eventLogRuntime = eventLogRuntime;
        this.changeListeners = new Map();
        this.updateSession({
            sessionId: sessionId,
            documentType: documentType,
            resourceRef: resourceRef
        });
    }

    updateSession({sessionId = undefined, documentType = undefined, resourceRef = undefined} = {}) {
        if (typeof sessionId !== 'undefined') {
            this.sessionId = normalizeNullableString(sessionId);
        }
        if (typeof documentType !== 'undefined') {
            this.documentType = normalizeNullableString(documentType);
        }
        if (typeof resourceRef !== 'undefined') {
            this.resourceRef = normalizeNullableString(resourceRef);
        }
    }

    getSessionId() {
        return this.sessionId;
    }

    getDocumentType() {
        return this.documentType;
    }

    getResourceRef() {
        return this.resourceRef;
    }

    getPlanningContextDescriptor() {
        return {
            documentSessionId: this.getSessionId(),
            documentType: this.getDocumentType(),
            resourceRef: this.getResourceRef()
        };
    }

    setHistoryRuntime(historyRuntime) {
        this.historyRuntime = historyRuntime;
    }

    getHistoryRuntime() {
        return this.historyRuntime;
    }

    setSessionManager(sessionManager) {
        this.sessionManager = sessionManager;
    }

    getSessionManager() {
        return this.sessionManager;
    }

    setEventLogRuntime(eventLogRuntime) {
        this.eventLogRuntime = eventLogRuntime;
    }

    getEventLogRuntime() {
        return this.eventLogRuntime;
    }

    addChangeListener(listener) {
        if (listener == null) {
            return false;
        }
        this.changeListeners.set(listener, listener);
        return true;
    }

    removeChangeListener(listener) {
        return this.changeListeners.delete(listener);
    }

    dispatch(actionName, payload, route) {
        let normalizedActionName = normalizeNullableString(actionName);
        if (normalizedActionName === 'capture') {
            return this.capture(payload, {route: route});
        }
        if (normalizedActionName === 'getCurrentSnapshot') {
            return this.getCurrentSnapshot(payload, {route: route});
        }
        if (normalizedActionName === 'canUndo') {
            return this.canUndo(payload, {route: route});
        }
        if (normalizedActionName === 'canRedo') {
            return this.canRedo(payload, {route: route});
        }
        if (normalizedActionName === 'undo') {
            return this.undo(payload, {route: route});
        }
        if (normalizedActionName === 'redo') {
            return this.redo(payload, {route: route});
        }
        if (normalizedActionName === 'size') {
            return this.size(payload, {route: route});
        }
        return null;
    }

    capture(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let normalizedInput = input != null && typeof input === 'object'
            ? input
            : {state: input};
        let contextId = this.resolveContextId(normalizedInput, route);
        let state = normalizedInput != null ? normalizedInput.state : null;

        if (historyRuntime == null || contextId == null || state == null || typeof historyRuntime.captureOf !== 'function') {
            return null;
        }

        let snapshot = historyRuntime.captureOf(
            contextId,
            state,
            normalizeNullableString(normalizedInput.messageKey),
            normalizedInput.time
        );

        if (snapshot != null) {
            this.appendEntry(EDITOR_UNDO_ENTRY_TYPES.CAPTURE, contextId, snapshot);
            this.fireChanged(EDITOR_UNDO_ENTRY_TYPES.CAPTURE, contextId, snapshot);
        }

        return snapshot;
    }

    getCurrentSnapshot(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let contextId = this.resolveContextId(input, route);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.getCurrentSnapshotOf !== 'function') {
            return null;
        }
        return historyRuntime.getCurrentSnapshotOf(contextId);
    }

    canUndo(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let contextId = this.resolveContextId(input, route);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.canUndoOf !== 'function') {
            return false;
        }
        return historyRuntime.canUndoOf(contextId);
    }

    canRedo(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let contextId = this.resolveContextId(input, route);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.canRedoOf !== 'function') {
            return false;
        }
        return historyRuntime.canRedoOf(contextId);
    }

    undo(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let contextId = this.resolveContextId(input, route);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.undoOf !== 'function') {
            return null;
        }

        let snapshot = historyRuntime.undoOf(contextId);
        if (snapshot != null) {
            this.appendEntry(EDITOR_UNDO_ENTRY_TYPES.UNDO, contextId, snapshot);
            this.fireChanged(EDITOR_UNDO_ENTRY_TYPES.UNDO, contextId, snapshot);
        }
        return snapshot;
    }

    redo(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let contextId = this.resolveContextId(input, route);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.redoOf !== 'function') {
            return null;
        }

        let snapshot = historyRuntime.redoOf(contextId);
        if (snapshot != null) {
            this.appendEntry(EDITOR_UNDO_ENTRY_TYPES.REDO, contextId, snapshot);
            this.fireChanged(EDITOR_UNDO_ENTRY_TYPES.REDO, contextId, snapshot);
        }
        return snapshot;
    }

    size(input = null, {route = null} = {}) {
        let historyRuntime = this.getHistoryRuntime();
        let contextId = this.resolveContextId(input, route);
        if (historyRuntime == null || contextId == null || typeof historyRuntime.sizeOf !== 'function') {
            return 0;
        }
        return historyRuntime.sizeOf(contextId);
    }

    resolveContextId(input = null, route = null) {
        let normalizedInput = input != null && typeof input === 'object' ? input : {};
        let inputContextId = normalizeNullableString(normalizedInput.contextId);
        if (inputContextId != null) {
            return inputContextId;
        }

        let routeContextId = route != null ? normalizeNullableString(route.activeContextId) : null;
        if (routeContextId != null) {
            return routeContextId;
        }

        let manager = this.getSessionManager();
        let session = manager != null && typeof manager.getSession === 'function'
            ? manager.getSession(this.getSessionId())
            : null;
        return session != null && typeof session.getActiveContextId === 'function'
            ? normalizeNullableString(session.getActiveContextId())
            : null;
    }

    appendEntry(entryType, contextId, snapshot) {
        let eventLogRuntime = this.getEventLogRuntime();
        if (eventLogRuntime == null || typeof eventLogRuntime.append !== 'function') {
            return;
        }

        eventLogRuntime.append({
            id: createRuntimeEntryId(),
            type: entryType,
            sessionId: this.getSessionId(),
            documentType: this.getDocumentType(),
            resourceRef: this.getResourceRef(),
            contextId: contextId,
            snapshotTime: snapshot != null && typeof snapshot.getTime === 'function'
                ? snapshot.getTime()
                : null,
            snapshotMessageKey: snapshot != null && typeof snapshot.getMessageKey === 'function'
                ? snapshot.getMessageKey()
                : null,
            timestamp: new Date().toISOString()
        });
    }

    fireChanged(entryType, contextId, snapshot) {
        if (this.changeListeners.size === 0) {
            return;
        }

        let event = {
            type: entryType,
            sessionId: this.getSessionId(),
            documentType: this.getDocumentType(),
            resourceRef: this.getResourceRef(),
            contextId: contextId,
            snapshot: snapshot
        };

        for (let listener of this.changeListeners.values()) {
            if (listener != null && typeof listener.stateChanged === 'function') {
                listener.stateChanged(event);
            }
        }
    }
}
