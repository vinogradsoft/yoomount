import EditorCommandRegistry from "./EditorCommandRegistry";
import EditorEventLogRuntime from "./EditorEventLogRuntime";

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

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

export default class EditorCommandRuntime {

    constructor({sessionId = null, documentType = null, resourceRef = null, registry = null, eventLogRuntime = null} = {}) {
        this.sessionId = null;
        this.documentType = null;
        this.resourceRef = null;
        this.registry = registry || new EditorCommandRegistry();
        this.listeners = [];
        this.eventLogRuntime = eventLogRuntime || new EditorEventLogRuntime({
            sessionId: sessionId,
            documentType: documentType,
            resourceRef: resourceRef
        });
        this.updateSession({sessionId: sessionId, documentType: documentType, resourceRef: resourceRef});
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
        if (this.eventLogRuntime != null && typeof this.eventLogRuntime.updateSession === 'function') {
            this.eventLogRuntime.updateSession({
                sessionId: this.sessionId,
                documentType: this.documentType,
                resourceRef: this.resourceRef
            });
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

    getRegistry() {
        return this.registry;
    }

    setEventLogRuntime(eventLogRuntime) {
        this.eventLogRuntime = eventLogRuntime;
        if (this.eventLogRuntime != null && typeof this.eventLogRuntime.updateSession === 'function') {
            this.eventLogRuntime.updateSession({
                sessionId: this.sessionId,
                documentType: this.documentType,
                resourceRef: this.resourceRef
            });
        }
    }

    getEventLogRuntime() {
        return this.eventLogRuntime;
    }

    registerCommand(commandType, handler) {
        return this.registry.register(commandType, handler);
    }

    unregisterCommand(commandType) {
        return this.registry.unregister(commandType);
    }

    hasCommand(commandType) {
        return this.registry.has(commandType);
    }

    listCommands() {
        return this.registry.list();
    }

    addListener(listener) {
        if (listener == null || this.listeners.indexOf(listener) !== -1) {
            return false;
        }
        this.listeners.push(listener);
        return true;
    }

    removeListener(listener) {
        let index = this.listeners.indexOf(listener);
        if (index === -1) {
            return false;
        }
        this.listeners.splice(index, 1);
        return true;
    }

    clearListeners() {
        this.listeners = [];
    }

    getEntries() {
        if (this.eventLogRuntime != null && typeof this.eventLogRuntime.getEntries === 'function') {
            return this.eventLogRuntime.getEntries();
        }
        return [];
    }

    clearEntries() {
        if (this.eventLogRuntime != null && typeof this.eventLogRuntime.clear === 'function') {
            this.eventLogRuntime.clear();
        }
    }

    dispatch(actionName, payload, route) {
        let normalizedActionName = normalizeNullableString(actionName);
        if (normalizedActionName === 'execute') {
            return this.execute(payload, {route: route});
        }
        if (normalizedActionName === 'executeBatch') {
            return this.executeBatch(payload, {route: route});
        }
        return null;
    }

    execute(commandInput, {route = null} = {}) {
        let command = this.normalizeCommand(commandInput, route);
        let handler = this.registry.get(command.type);

        if (handler == null) {
            let failure = this.createFailureEntry(command, route, 'UNKNOWN_COMMAND', 'Unknown editor command "' + command.type + '"');
            this.pushEntry(failure);
            this.emit('executeError', failure);
            return failure;
        }

        this.emit('beforeExecute', command);

        try {
            let output = handler({
                command: cloneValue(command),
                route: route,
                runtime: this
            });
            let success = this.createSuccessEntry(command, route, output);
            this.pushEntry(success);
            this.emit('afterExecute', success);
            return success;
        } catch (error) {
            let failure = this.createFailureEntry(command, route, 'EXECUTION_FAILED', String(error != null && error.message ? error.message : error));
            this.pushEntry(failure);
            this.emit('executeError', failure);
            return failure;
        }
    }

    executeBatch(batchInput, {route = null} = {}) {
        let commands = this.normalizeBatch(batchInput);
        let results = [];

        for (let i = 0; i < commands.length; i++) {
            let result = this.execute(commands[i], {route: route});
            results.push(result);
            if (!result.ok) {
                return {
                    ok: false,
                    results: results
                };
            }
        }

        return {
            ok: true,
            results: results
        };
    }

    normalizeBatch(batchInput) {
        if (Array.isArray(batchInput)) {
            return batchInput.slice();
        }

        if (batchInput != null && typeof batchInput === 'object' && Array.isArray(batchInput.commands)) {
            return batchInput.commands.slice();
        }

        return [];
    }

    normalizeCommand(commandInput, route) {
        let input = commandInput != null && typeof commandInput === 'object' ? commandInput : {};
        let routeSessionId = route != null ? normalizeNullableString(route.sessionId) : null;
        let routeDocumentType = route != null ? normalizeNullableString(route.documentType) : null;
        let routeActiveContextId = route != null ? normalizeNullableString(route.activeContextId) : null;
        let routeActiveViewId = route != null ? normalizeNullableString(route.activeViewId) : null;
        let meta = input.meta != null && typeof input.meta === 'object' ? cloneValue(input.meta) : {};

        if (meta.sessionId == null && routeSessionId != null) {
            meta.sessionId = routeSessionId;
        }
        if (meta.documentType == null && routeDocumentType != null) {
            meta.documentType = routeDocumentType;
        }
        if (meta.activeContextId == null && routeActiveContextId != null) {
            meta.activeContextId = routeActiveContextId;
        }
        if (meta.activeViewId == null && routeActiveViewId != null) {
            meta.activeViewId = routeActiveViewId;
        }

        return {
            id: normalizeNullableString(input.id) || this.createCommandId(),
            type: normalizeNullableString(input.type) || 'unknown',
            payload: cloneValue(input.payload),
            timestamp: typeof input.timestamp === 'string' && input.timestamp.length > 0
                ? input.timestamp
                : new Date().toISOString(),
            meta: meta
        };
    }

    createSuccessEntry(command, route, output) {
        return {
            ok: true,
            command: cloneValue(command),
            sessionId: this.resolveSessionId(command, route),
            documentType: this.resolveDocumentType(command, route),
            resourceRef: this.resolveResourceRef(),
            activeContextId: this.resolveActiveContextId(command, route),
            activeViewId: this.resolveActiveViewId(command, route),
            output: cloneValue(output)
        };
    }

    createFailureEntry(command, route, code, message) {
        return {
            ok: false,
            command: cloneValue(command),
            sessionId: this.resolveSessionId(command, route),
            documentType: this.resolveDocumentType(command, route),
            resourceRef: this.resolveResourceRef(),
            activeContextId: this.resolveActiveContextId(command, route),
            activeViewId: this.resolveActiveViewId(command, route),
            error: {
                code: code,
                message: message
            }
        };
    }

    resolveSessionId(command, route) {
        return normalizeNullableString(command != null && command.meta != null ? command.meta.sessionId : null)
            || normalizeNullableString(route != null ? route.sessionId : null)
            || this.sessionId;
    }

    resolveDocumentType(command, route) {
        return normalizeNullableString(command != null && command.meta != null ? command.meta.documentType : null)
            || normalizeNullableString(route != null ? route.documentType : null)
            || this.documentType;
    }

    resolveActiveContextId(command, route) {
        return normalizeNullableString(command != null && command.meta != null ? command.meta.activeContextId : null)
            || normalizeNullableString(route != null ? route.activeContextId : null);
    }

    resolveActiveViewId(command, route) {
        return normalizeNullableString(command != null && command.meta != null ? command.meta.activeViewId : null)
            || normalizeNullableString(route != null ? route.activeViewId : null);
    }

    resolveResourceRef() {
        return this.resourceRef;
    }

    createCommandId() {
        return 'cmd-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8);
    }

    pushEntry(entry) {
        if (this.eventLogRuntime != null && typeof this.eventLogRuntime.append === 'function') {
            this.eventLogRuntime.append(entry);
        }
    }

    emit(methodName, payload) {
        for (let i = 0; i < this.listeners.length; i++) {
            let listener = this.listeners[i];
            if (listener != null && typeof listener[methodName] === 'function') {
                listener[methodName](cloneValue(payload));
            }
        }
    }
}
