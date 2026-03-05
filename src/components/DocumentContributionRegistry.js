function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

function normalizeStringArray(value) {
    if (!Array.isArray(value)) {
        return [];
    }

    let items = [];
    for (let i = 0; i < value.length; i++) {
        let item = normalizeNullableString(value[i]);
        if (item != null && items.indexOf(item) === -1) {
            items.push(item);
        }
    }
    return items;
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

function normalizeOrder(value) {
    if (Number.isFinite(value)) {
        return Math.trunc(value);
    }
    return 0;
}

function normalizeScopeType(value) {
    let normalized = normalizeNullableString(value);
    if (normalized === 'session' || normalized === 'documentType' || normalized === 'default') {
        return normalized;
    }
    return null;
}

function descriptorCompare(left, right) {
    if (left.order !== right.order) {
        return left.order - right.order;
    }
    if (left.category !== right.category) {
        return left.category.localeCompare(right.category);
    }
    return left.id.localeCompare(right.id);
}

export default class DocumentContributionRegistry {

    constructor(sessionManager = null) {
        this.sessionManager = sessionManager;
        this.records = new Map();
        this.changeListeners = new Map();
    }

    setSessionManager(sessionManager) {
        this.sessionManager = sessionManager;
    }

    getSessionManager() {
        return this.sessionManager;
    }

    registerContribution(descriptor) {
        let normalizedDescriptor = this.normalizeDescriptor(descriptor);
        if (normalizedDescriptor == null) {
            return null;
        }

        this.records.set(normalizedDescriptor.registrationKey, normalizedDescriptor);
        this.fireChanged({
            type: 'register',
            registrationKey: normalizedDescriptor.registrationKey,
            descriptor: this.createDescriptorOutput(normalizedDescriptor)
        });
        return normalizedDescriptor.registrationKey;
    }

    registerDefaultContribution(descriptor) {
        return this.registerContribution(Object.assign({}, descriptor, {
            scopeType: 'default'
        }));
    }

    registerDocumentTypeContribution(documentType, descriptor) {
        return this.registerContribution(Object.assign({}, descriptor, {
            scopeType: 'documentType',
            documentType: documentType
        }));
    }

    registerSessionContribution(sessionId, descriptor) {
        return this.registerContribution(Object.assign({}, descriptor, {
            scopeType: 'session',
            sessionId: sessionId
        }));
    }

    unregisterContribution(idOrKey, scope = null) {
        let registrationKey = this.resolveRegistrationKey(idOrKey, scope);
        if (registrationKey == null) {
            return false;
        }
        let removed = this.records.delete(registrationKey);
        if (removed) {
            this.fireChanged({
                type: 'unregister',
                registrationKey: registrationKey
            });
        }
        return removed;
    }

    getContribution(idOrKey, scope = null) {
        let registrationKey = this.resolveRegistrationKey(idOrKey, scope);
        if (registrationKey == null) {
            return null;
        }
        let record = this.records.get(registrationKey) || null;
        return record != null ? this.createDescriptorOutput(record) : null;
    }

    listContributions(filter = null) {
        let items = [];
        let normalizedFilter = this.normalizeFilter(filter);
        for (let record of this.records.values()) {
            if (this.matchesFilter(record, normalizedFilter)) {
                items.push(this.createDescriptorOutput(record));
            }
        }
        items.sort(descriptorCompare);
        return items;
    }

    getActiveContributions(filter = null, route = null) {
        let resolvedRoute = this.resolveRoute(route);
        let normalizedFilter = this.normalizeFilter(filter);
        let items = [];

        for (let record of this.records.values()) {
            if (!this.matchesScope(record, resolvedRoute)) {
                continue;
            }
            if (!this.matchesFilter(record, normalizedFilter)) {
                continue;
            }
            items.push(this.createDescriptorOutput(record));
        }

        items.sort(descriptorCompare);
        return items;
    }

    size() {
        return this.records.size;
    }

    clear() {
        this.records = new Map();
        this.fireChanged({
            type: 'clear'
        });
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
        if (normalizedActionName === 'resolve') {
            return this.getActiveContributions(payload, route);
        }
        if (normalizedActionName === 'list') {
            return this.listContributions(payload);
        }
        if (normalizedActionName === 'get') {
            if (payload != null && typeof payload === 'object') {
                return this.getContribution(payload.id || payload.registrationKey || null, payload.scope || null);
            }
            return this.getContribution(payload);
        }
        return null;
    }

    resolveRegistrationKey(idOrKey, scope = null) {
        let normalizedIdOrKey = normalizeNullableString(idOrKey);
        if (normalizedIdOrKey == null) {
            return null;
        }

        if (this.records.has(normalizedIdOrKey)) {
            return normalizedIdOrKey;
        }

        let normalizedScope = this.normalizeScope(scope);
        if (normalizedScope != null) {
            return this.createRegistrationKey(normalizedIdOrKey, normalizedScope.scopeType, normalizedScope.sessionId, normalizedScope.documentType);
        }

        for (let record of this.records.values()) {
            if (record.id === normalizedIdOrKey) {
                return record.registrationKey;
            }
        }

        return null;
    }

    normalizeDescriptor(descriptor) {
        if (descriptor == null || typeof descriptor !== 'object') {
            return null;
        }

        let id = normalizeNullableString(descriptor.id);
        let category = normalizeNullableString(descriptor.category);
        let scope = this.normalizeScope(descriptor.scope || descriptor);
        if (id == null || category == null || scope == null) {
            return null;
        }

        let targetSlots = normalizeStringArray(descriptor.targetSlots);
        let fallbackSlot = normalizeNullableString(descriptor.targetSlot) || normalizeNullableString(descriptor.slot);
        if (targetSlots.length === 0 && fallbackSlot != null) {
            targetSlots.push(fallbackSlot);
        }

        let registrationKey = this.createRegistrationKey(id, scope.scopeType, scope.sessionId, scope.documentType);

        return {
            registrationKey: registrationKey,
            id: id,
            category: category,
            label: normalizeNullableString(descriptor.label) || id,
            targetSlots: targetSlots,
            order: normalizeOrder(descriptor.order),
            scopeType: scope.scopeType,
            sessionId: scope.sessionId,
            documentType: scope.documentType,
            contribution: Object.prototype.hasOwnProperty.call(descriptor, 'contribution')
                ? descriptor.contribution
                : null,
            factory: typeof descriptor.factory === 'function' ? descriptor.factory : null,
            meta: cloneValue(descriptor.meta)
        };
    }

    normalizeScope(scopeInput) {
        if (scopeInput == null || typeof scopeInput !== 'object') {
            return {
                scopeType: 'default',
                sessionId: null,
                documentType: null
            };
        }

        let scopeType = normalizeScopeType(scopeInput.scopeType) || normalizeScopeType(scopeInput.type) || 'default';
        let sessionId = normalizeNullableString(scopeInput.sessionId);
        let documentType = normalizeNullableString(scopeInput.documentType);

        if (scopeType === 'session') {
            if (sessionId == null) {
                return null;
            }
            return {
                scopeType: scopeType,
                sessionId: sessionId,
                documentType: null
            };
        }

        if (scopeType === 'documentType') {
            if (documentType == null) {
                return null;
            }
            return {
                scopeType: scopeType,
                sessionId: null,
                documentType: documentType
            };
        }

        return {
            scopeType: 'default',
            sessionId: null,
            documentType: null
        };
    }

    normalizeFilter(filter) {
        let input = filter != null && typeof filter === 'object' ? filter : {};
        let targetSlots = normalizeStringArray(input.targetSlots);
        let fallbackSlot = normalizeNullableString(input.targetSlot) || normalizeNullableString(input.slot);
        if (targetSlots.length === 0 && fallbackSlot != null) {
            targetSlots.push(fallbackSlot);
        }

        return {
            category: normalizeNullableString(input.category),
            scopeType: normalizeScopeType(input.scopeType),
            sessionId: normalizeNullableString(input.sessionId),
            documentType: normalizeNullableString(input.documentType),
            targetSlots: targetSlots
        };
    }

    resolveRoute(route) {
        if (route != null && typeof route === 'object') {
            return {
                sessionId: normalizeNullableString(route.sessionId),
                documentType: normalizeNullableString(route.documentType)
            };
        }

        let sessionManager = this.getSessionManager();
        if (sessionManager == null || typeof sessionManager.getActiveSession !== 'function') {
            return {
                sessionId: null,
                documentType: null
            };
        }

        let session = sessionManager.getActiveSession();
        if (session == null) {
            return {
                sessionId: null,
                documentType: null
            };
        }

        return {
            sessionId: typeof session.getSessionId === 'function' ? normalizeNullableString(session.getSessionId()) : null,
            documentType: typeof session.getDocumentType === 'function' ? normalizeNullableString(session.getDocumentType()) : null
        };
    }

    matchesScope(record, route) {
        if (record.scopeType === 'default') {
            return true;
        }
        if (record.scopeType === 'documentType') {
            return record.documentType != null && route.documentType === record.documentType;
        }
        if (record.scopeType === 'session') {
            return record.sessionId != null && route.sessionId === record.sessionId;
        }
        return false;
    }

    matchesFilter(record, filter) {
        if (filter.category != null && record.category !== filter.category) {
            return false;
        }
        if (filter.scopeType != null && record.scopeType !== filter.scopeType) {
            return false;
        }
        if (filter.sessionId != null && record.sessionId !== filter.sessionId) {
            return false;
        }
        if (filter.documentType != null && record.documentType !== filter.documentType) {
            return false;
        }
        if (filter.targetSlots.length > 0 && record.targetSlots.length > 0) {
            let matches = false;
            for (let i = 0; i < filter.targetSlots.length; i++) {
                if (record.targetSlots.indexOf(filter.targetSlots[i]) !== -1) {
                    matches = true;
                    break;
                }
            }
            if (!matches) {
                return false;
            }
        }
        return true;
    }

    createRegistrationKey(id, scopeType, sessionId, documentType) {
        if (scopeType === 'session') {
            return 'session:' + sessionId + ':' + id;
        }
        if (scopeType === 'documentType') {
            return 'documentType:' + documentType + ':' + id;
        }
        return 'default:' + id;
    }

    createDescriptorOutput(record) {
        return {
            registrationKey: record.registrationKey,
            id: record.id,
            category: record.category,
            label: record.label,
            targetSlots: record.targetSlots.slice(),
            order: record.order,
            scopeType: record.scopeType,
            sessionId: record.sessionId,
            documentType: record.documentType,
            contribution: record.contribution,
            factory: record.factory,
            meta: cloneValue(record.meta)
        };
    }

    fireChanged(change) {
        for (let listener of this.changeListeners.values()) {
            if (listener != null && typeof listener.stateChanged === 'function') {
                listener.stateChanged(change);
                continue;
            }

            if (typeof listener === 'function') {
                listener(change);
            }
        }
    }
}
