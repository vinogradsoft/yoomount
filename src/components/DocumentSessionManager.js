import DocumentSession from "./DocumentSession";

function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function cloneSessionInput(input = {}) {
    return Object.assign({}, input);
}

export default class DocumentSessionManager {

    constructor() {
        this.sessionOrder = [];
        this.sessionMap = new Map();
        this.contextToSessionId = new Map();
        this.activeSessionId = null;
    }

    openSession(input = {}) {
        let sessionId = this.resolveSessionId(input);
        let current = this.sessionMap.get(sessionId) || null;

        if (current == null) {
            let session = new DocumentSession(Object.assign({}, cloneSessionInput(input), {
                sessionId: sessionId
            }));
            this.sessionMap.set(sessionId, session);
            this.sessionOrder.push(sessionId);
        } else {
            current.update(Object.assign({}, cloneSessionInput(input), {
                sessionId: sessionId
            }));
        }

        if (input.activate !== false) {
            this.activeSessionId = sessionId;
        }

        return sessionId;
    }

    updateSession(input = {}) {
        let sessionId = this.resolveSessionId(input);
        let session = this.sessionMap.get(sessionId);
        if (session == null) {
            return false;
        }
        session.update(Object.assign({}, cloneSessionInput(input), {
            sessionId: sessionId
        }));
        return true;
    }

    closeSession(sessionId) {
        let normalized = normalizeNullableString(sessionId);
        if (normalized == null || !this.sessionMap.has(normalized)) {
            return false;
        }

        let session = this.sessionMap.get(normalized);
        let contextIds = session.getContextIds();
        for (let i = 0; i < contextIds.length; i++) {
            this.contextToSessionId.delete(contextIds[i]);
        }

        let removedIndex = this.sessionOrder.indexOf(normalized);
        this.sessionMap.delete(normalized);
        if (removedIndex !== -1) {
            this.sessionOrder.splice(removedIndex, 1);
        }

        if (this.activeSessionId === normalized) {
            if (this.sessionOrder.length === 0) {
                this.activeSessionId = null;
            } else {
                let nextIndex = removedIndex;
                if (nextIndex >= this.sessionOrder.length) {
                    nextIndex = this.sessionOrder.length - 1;
                }
                this.activeSessionId = this.sessionOrder[nextIndex];
            }
        }

        return true;
    }

    attachContext(sessionId, contextId, {activate = false} = {}) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        let normalizedContextId = normalizeNullableString(contextId);
        if (normalizedSessionId == null || normalizedContextId == null) {
            return false;
        }

        let session = this.sessionMap.get(normalizedSessionId);
        if (session == null) {
            return false;
        }

        let previousSessionId = this.contextToSessionId.get(normalizedContextId) || null;
        if (previousSessionId != null && previousSessionId !== normalizedSessionId) {
            this.detachContext(normalizedContextId);
        }

        session.attachContext(normalizedContextId);
        this.contextToSessionId.set(normalizedContextId, normalizedSessionId);

        if (activate) {
            this.activeSessionId = normalizedSessionId;
            session.update({
                activeContextId: normalizedContextId
            });
        }

        return true;
    }

    detachContext(contextId) {
        let normalizedContextId = normalizeNullableString(contextId);
        if (normalizedContextId == null) {
            return false;
        }

        let sessionId = this.contextToSessionId.get(normalizedContextId) || null;
        if (sessionId == null) {
            return false;
        }

        let session = this.sessionMap.get(sessionId) || null;
        this.contextToSessionId.delete(normalizedContextId);

        if (session == null) {
            return false;
        }

        session.detachContext(normalizedContextId);
        if (session.getContextIds().length === 0) {
            return this.closeSession(sessionId);
        }

        if (this.activeSessionId == null) {
            this.activeSessionId = sessionId;
        }

        return true;
    }

    selectSession(sessionId) {
        let normalized = normalizeNullableString(sessionId);
        if (normalized == null || !this.sessionMap.has(normalized)) {
            return false;
        }
        this.activeSessionId = normalized;
        return true;
    }

    selectSessionByContextId(contextId) {
        let normalizedContextId = normalizeNullableString(contextId);
        if (normalizedContextId == null) {
            return false;
        }

        let sessionId = this.contextToSessionId.get(normalizedContextId) || null;
        if (sessionId == null) {
            return false;
        }

        this.setSessionActiveContext(sessionId, normalizedContextId);
        return this.selectSession(sessionId);
    }

    setSessionActiveContext(sessionId, contextId) {
        return this.updateSession({
            sessionId: sessionId,
            activeContextId: contextId
        });
    }

    setSessionActiveView(sessionId, viewId) {
        return this.updateSession({
            sessionId: sessionId,
            activeViewId: viewId
        });
    }

    setSessionLifecycleState(sessionId, lifecycleState) {
        return this.updateSession({
            sessionId: sessionId,
            lifecycleState: lifecycleState
        });
    }

    setSessionDirty(sessionId, dirty) {
        return this.updateSession({
            sessionId: sessionId,
            dirty: !!dirty
        });
    }

    getActiveSessionId() {
        return this.activeSessionId;
    }

    getActiveSession() {
        return this.getSession(this.activeSessionId);
    }

    getSession(sessionId) {
        let normalized = normalizeNullableString(sessionId);
        if (normalized == null) {
            return null;
        }
        return this.sessionMap.get(normalized) || null;
    }

    getSessionByContextId(contextId) {
        let normalizedContextId = normalizeNullableString(contextId);
        if (normalizedContextId == null) {
            return null;
        }
        let sessionId = this.contextToSessionId.get(normalizedContextId) || null;
        return sessionId != null ? this.getSession(sessionId) : null;
    }

    getSessionIdByContextId(contextId) {
        let normalizedContextId = normalizeNullableString(contextId);
        if (normalizedContextId == null) {
            return null;
        }
        return this.contextToSessionId.get(normalizedContextId) || null;
    }

    getSessions() {
        let sessions = [];
        for (let i = 0; i < this.sessionOrder.length; i++) {
            let sessionId = this.sessionOrder[i];
            let session = this.sessionMap.get(sessionId);
            if (session != null) {
                sessions.push(session);
            }
        }
        return sessions;
    }

    size() {
        return this.sessionOrder.length;
    }

    resolveSessionId(input = {}) {
        let provided = normalizeNullableString(input.sessionId) || normalizeNullableString(input.id);
        if (provided != null) {
            return provided;
        }
        return "docsess-" + Date.now().toString(36) + "-" + Math.random().toString(36).substring(2, 8);
    }
}
