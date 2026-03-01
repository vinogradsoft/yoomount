function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function getNestedMap(map, key) {
    let nested = map.get(key);
    if (nested == null) {
        nested = new Map();
        map.set(key, nested);
    }
    return nested;
}

export default class ActiveDocumentRouter {

    constructor(sessionManager = null) {
        this.sessionManager = sessionManager;
        this.sessionTargets = new Map();
        this.documentTypeTargets = new Map();
        this.defaultTargets = new Map();
    }

    setSessionManager(sessionManager) {
        this.sessionManager = sessionManager;
    }

    getSessionManager() {
        return this.sessionManager;
    }

    registerSessionTarget(sessionId, channel, target) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedSessionId == null || normalizedChannel == null || target == null) {
            return false;
        }

        getNestedMap(this.sessionTargets, normalizedSessionId).set(normalizedChannel, target);
        return true;
    }

    unregisterSessionTarget(sessionId, channel) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedSessionId == null || normalizedChannel == null) {
            return false;
        }

        let nested = this.sessionTargets.get(normalizedSessionId);
        if (nested == null) {
            return false;
        }

        let removed = nested.delete(normalizedChannel);
        if (nested.size === 0) {
            this.sessionTargets.delete(normalizedSessionId);
        }
        return removed;
    }

    registerDocumentTypeTarget(documentType, channel, target) {
        let normalizedDocumentType = normalizeNullableString(documentType);
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedDocumentType == null || normalizedChannel == null || target == null) {
            return false;
        }

        getNestedMap(this.documentTypeTargets, normalizedDocumentType).set(normalizedChannel, target);
        return true;
    }

    unregisterDocumentTypeTarget(documentType, channel) {
        let normalizedDocumentType = normalizeNullableString(documentType);
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedDocumentType == null || normalizedChannel == null) {
            return false;
        }

        let nested = this.documentTypeTargets.get(normalizedDocumentType);
        if (nested == null) {
            return false;
        }

        let removed = nested.delete(normalizedChannel);
        if (nested.size === 0) {
            this.documentTypeTargets.delete(normalizedDocumentType);
        }
        return removed;
    }

    registerDefaultTarget(channel, target) {
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedChannel == null || target == null) {
            return false;
        }

        this.defaultTargets.set(normalizedChannel, target);
        return true;
    }

    unregisterDefaultTarget(channel) {
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedChannel == null) {
            return false;
        }
        return this.defaultTargets.delete(normalizedChannel);
    }

    getActiveSessionId() {
        let manager = this.getSessionManager();
        if (manager == null || typeof manager.getActiveSessionId !== 'function') {
            return null;
        }
        return manager.getActiveSessionId();
    }

    getActiveSession() {
        let manager = this.getSessionManager();
        if (manager == null || typeof manager.getActiveSession !== 'function') {
            return null;
        }
        return manager.getActiveSession();
    }

    getActiveRoute(channel) {
        let normalizedChannel = normalizeNullableString(channel);
        if (normalizedChannel == null) {
            return null;
        }

        let session = this.getActiveSession();
        let sessionId = session != null && typeof session.getSessionId === 'function'
            ? session.getSessionId()
            : null;
        let documentType = session != null && typeof session.getDocumentType === 'function'
            ? session.getDocumentType()
            : null;
        let activeContextId = session != null && typeof session.getActiveContextId === 'function'
            ? session.getActiveContextId()
            : null;
        let activeViewId = session != null && typeof session.getActiveViewId === 'function'
            ? session.getActiveViewId()
            : null;

        let sessionTarget = this.resolveSessionTarget(sessionId, normalizedChannel);
        if (sessionTarget != null) {
            return this.createRoute('session', normalizedChannel, sessionTarget, session, sessionId, documentType, activeContextId, activeViewId);
        }

        let documentTypeTarget = this.resolveDocumentTypeTarget(documentType, normalizedChannel);
        if (documentTypeTarget != null) {
            return this.createRoute('documentType', normalizedChannel, documentTypeTarget, session, sessionId, documentType, activeContextId, activeViewId);
        }

        let defaultTarget = this.defaultTargets.get(normalizedChannel) || null;
        if (defaultTarget != null) {
            return this.createRoute('default', normalizedChannel, defaultTarget, session, sessionId, documentType, activeContextId, activeViewId);
        }

        return null;
    }

    canRoute(channel, actionName = null) {
        let route = this.getActiveRoute(channel);
        if (route == null) {
            return false;
        }
        return this.canInvoke(route.target, actionName);
    }

    route(channel, actionName, payload = null) {
        let route = this.getActiveRoute(channel);
        if (route == null) {
            return null;
        }
        if (!this.canInvoke(route.target, actionName)) {
            return null;
        }
        return this.invoke(route.target, actionName, payload, route);
    }

    resolveSessionTarget(sessionId, channel) {
        let normalizedSessionId = normalizeNullableString(sessionId);
        if (normalizedSessionId == null) {
            return null;
        }
        let nested = this.sessionTargets.get(normalizedSessionId);
        return nested != null ? nested.get(channel) || null : null;
    }

    resolveDocumentTypeTarget(documentType, channel) {
        let normalizedDocumentType = normalizeNullableString(documentType);
        if (normalizedDocumentType == null) {
            return null;
        }
        let nested = this.documentTypeTargets.get(normalizedDocumentType);
        return nested != null ? nested.get(channel) || null : null;
    }

    createRoute(level, channel, target, session, sessionId, documentType, activeContextId, activeViewId) {
        return {
            level: level,
            channel: channel,
            target: target,
            session: session,
            sessionId: sessionId,
            documentType: documentType,
            activeContextId: activeContextId,
            activeViewId: activeViewId
        };
    }

    canInvoke(target, actionName) {
        if (typeof target === 'function') {
            return true;
        }

        if (target != null && typeof target.dispatch === 'function') {
            return true;
        }

        let normalizedActionName = normalizeNullableString(actionName);
        if (target == null || normalizedActionName == null) {
            return false;
        }

        return typeof target[normalizedActionName] === 'function';
    }

    invoke(target, actionName, payload, route) {
        if (typeof target === 'function') {
            return target({
                actionName: actionName,
                payload: payload,
                route: route
            });
        }

        if (target != null && typeof target.dispatch === 'function') {
            return target.dispatch(actionName, payload, route);
        }

        return target[actionName](payload, route);
    }
}
