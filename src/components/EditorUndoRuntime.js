import {normalizeRuntimeTransportDescriptors} from "../bus/RuntimePluginContract";
import {
    createEditorUndoJobMessage,
    EDITOR_UNDO_CAPTURE_SNAPSHOT,
    EDITOR_UNDO_REDO,
    EDITOR_UNDO_REDO_APPLIED,
    EDITOR_UNDO_SNAPSHOT_CAPTURED,
    EDITOR_UNDO_UNDO,
    EDITOR_UNDO_UNDO_APPLIED,
    resolveEditorUndoMessageDescriptor
} from "./EditorUndoRuntimeIntentNames";

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function cloneValue(value) {
    if (typeof value === 'undefined') {
        return undefined;
    }

    if (typeof structuredClone === 'function') {
        try {
            return structuredClone(value);
        } catch (error) {
        }
    }

    try {
        return JSON.parse(JSON.stringify(value));
    } catch (error) {
        return value;
    }
}

function createRuntimeEntryId() {
    return 'undo-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8);
}

export const EDITOR_UNDO_ENTRY_TYPES = Object.freeze({
    CAPTURE: 'undo:capture',
    UNDO: 'undo:undo',
    REDO: 'undo:redo'
});

const EDITOR_UNDO_ENTRY_MESSAGES = Object.freeze({
    [EDITOR_UNDO_ENTRY_TYPES.CAPTURE]: EDITOR_UNDO_SNAPSHOT_CAPTURED,
    [EDITOR_UNDO_ENTRY_TYPES.UNDO]: EDITOR_UNDO_UNDO_APPLIED,
    [EDITOR_UNDO_ENTRY_TYPES.REDO]: EDITOR_UNDO_REDO_APPLIED
});

function resolveObject(value) {
    return value != null && typeof value === 'object' && !Array.isArray(value)
        ? value
        : null;
}

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function assertEditorUndoCommandMetadataContract(meta) {
    if (hasOwn(meta, 'payload') || hasOwn(meta, 'input')) {
        throw new Error('EditorUndoRuntime command data must use direct meta fields or meta.snapshot; meta.payload/meta.input are not supported');
    }
}

export default class EditorUndoRuntime {

    constructor({
        sessionId = null,
        documentType = null,
        resourceRef = null,
        historyRuntime = null,
        sessionManager = null,
        eventLogRuntime = null,
        pluginId = 'EditorUndoRuntime',
        instanceId = null,
        room = null
    } = {}) {
        this.pluginId = normalizeNullableString(pluginId) || 'EditorUndoRuntime';
        this.instanceId = normalizeNullableString(instanceId);
        this.runtimeRoom = normalizeNullableString(room);
        this.sender = null;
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

    getPluginId() {
        return this.pluginId;
    }

    getName() {
        return this.getInstanceId() || this.getPluginId();
    }

    getInstanceId() {
        return this.instanceId;
    }

    getType() {
        return 'hidden';
    }

    getRuntimeRoom() {
        return this.runtimeRoom;
    }

    setSender(sender) {
        this.sender = sender || null;
    }

    getSender() {
        return this.sender;
    }

    getDefaultRuntimeProfile() {
        return 'always-active';
    }

    getSupportedRuntimeProfiles() {
        return ['always-active'];
    }

    getTransportMessageDescriptors() {
        return normalizeRuntimeTransportDescriptors({
            accept: {
                [EDITOR_UNDO_CAPTURE_SNAPSHOT]: resolveEditorUndoMessageDescriptor(EDITOR_UNDO_CAPTURE_SNAPSHOT),
                [EDITOR_UNDO_UNDO]: resolveEditorUndoMessageDescriptor(EDITOR_UNDO_UNDO),
                [EDITOR_UNDO_REDO]: resolveEditorUndoMessageDescriptor(EDITOR_UNDO_REDO)
            },
            publish: {
                [EDITOR_UNDO_SNAPSHOT_CAPTURED]: resolveEditorUndoMessageDescriptor(EDITOR_UNDO_SNAPSHOT_CAPTURED),
                [EDITOR_UNDO_UNDO_APPLIED]: resolveEditorUndoMessageDescriptor(EDITOR_UNDO_UNDO_APPLIED),
                [EDITOR_UNDO_REDO_APPLIED]: resolveEditorUndoMessageDescriptor(EDITOR_UNDO_REDO_APPLIED)
            },
            subscribe: {}
        }, {
            room: this.getRuntimeRoom()
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [EDITOR_UNDO_CAPTURE_SNAPSHOT]: this.acceptCaptureSnapshot,
                [EDITOR_UNDO_UNDO]: this.acceptUndo,
                [EDITOR_UNDO_REDO]: this.acceptRedo
            },
            subscribe: {}
        };
    }

    acceptCaptureSnapshot(event) {
        let payload = this.resolveUndoIntentPayload(event);
        if (payload == null) {
            return false;
        }
        return this.capture(payload, {
            route: this.resolveUndoIntentRoute(event)
        }) != null;
    }

    acceptUndo(event) {
        let payload = this.resolveUndoIntentPayload(event);
        if (payload == null) {
            return false;
        }
        return this.undo(payload, {
            route: this.resolveUndoIntentRoute(event)
        }) != null;
    }

    acceptRedo(event) {
        let payload = this.resolveUndoIntentPayload(event);
        if (payload == null) {
            return false;
        }
        return this.redo(payload, {
            route: this.resolveUndoIntentRoute(event)
        }) != null;
    }

    resolveUndoIntentPayload(event = null) {
        let meta = resolveObject(event != null ? event.meta : null);
        if (meta == null) {
            return null;
        }
        assertEditorUndoCommandMetadataContract(meta);
        return resolveObject(meta.snapshot) || meta;
    }

    resolveUndoIntentRoute(event = null) {
        let meta = resolveObject(event != null ? event.meta : null);
        let explicitRoute = resolveObject(meta != null ? meta.route : null);
        let source = explicitRoute || meta || {};
        return {
            sessionId: normalizeNullableString(source.sessionId),
            documentType: normalizeNullableString(source.documentType),
            activeContextId: normalizeNullableString(source.activeContextId),
            activeViewId: normalizeNullableString(source.activeViewId)
        };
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
        this.emitTransportFact(event);
    }

    emitTransportFact(event) {
        let messageName = EDITOR_UNDO_ENTRY_MESSAGES[event != null ? event.type : null] || null;
        let sender = this.getSender();
        if (messageName == null || sender == null || typeof sender.sendMessage !== 'function') {
            return false;
        }

        sender.sendMessage(createEditorUndoJobMessage(messageName, this.createTransportEventMeta(event), {
            priority: 1
        }));
        return true;
    }

    createTransportEventMeta(event) {
        return {
            type: event.type,
            sessionId: event.sessionId,
            documentType: event.documentType,
            resourceRef: event.resourceRef,
            contextId: event.contextId,
            snapshot: this.createSnapshotDescriptor(event.snapshot)
        };
    }

    createSnapshotDescriptor(snapshot) {
        if (snapshot == null) {
            return null;
        }

        return {
            snapshotTime: typeof snapshot.getTime === 'function' ? snapshot.getTime() : null,
            snapshotMessageKey: typeof snapshot.getMessageKey === 'function' ? snapshot.getMessageKey() : null,
            state: typeof snapshot.getState === 'function' ? cloneValue(snapshot.getState()) : null
        };
    }
}
