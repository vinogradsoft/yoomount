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

function normalizeArray(value) {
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

export default class DocumentSession {

    constructor(input = {}) {
        this.sessionId = null;
        this.documentType = null;
        this.resourceRef = null;
        this.title = '';
        this.lifecycleState = 'editing';
        this.activeContextId = null;
        this.activeViewId = null;
        this.version = null;
        this.readOnly = false;
        this.dirty = false;
        this.contextIds = [];
        this.documentData = null;
        this.meta = null;
        this.update(input);
    }

    update(input = {}) {
        if (Object.prototype.hasOwnProperty.call(input, 'sessionId')) {
            this.sessionId = normalizeNullableString(input.sessionId);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'documentType')) {
            this.documentType = normalizeNullableString(input.documentType);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'resourceRef')) {
            this.resourceRef = normalizeNullableString(input.resourceRef);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'title') && typeof input.title === 'string') {
            this.title = typeof input.title === 'string' ? input.title : '';
        }
        if (Object.prototype.hasOwnProperty.call(input, 'lifecycleState')) {
            this.lifecycleState = normalizeNullableString(input.lifecycleState) || 'editing';
        }
        if (Object.prototype.hasOwnProperty.call(input, 'activeContextId')) {
            this.activeContextId = normalizeNullableString(input.activeContextId);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'activeViewId')) {
            this.activeViewId = normalizeNullableString(input.activeViewId);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'version')) {
            this.version = Number.isInteger(input.version) ? input.version : null;
        }
        if (Object.prototype.hasOwnProperty.call(input, 'readOnly')) {
            this.readOnly = !!input.readOnly;
        }
        if (Object.prototype.hasOwnProperty.call(input, 'dirty')) {
            this.dirty = !!input.dirty;
        }
        if (Object.prototype.hasOwnProperty.call(input, 'contextIds')) {
            this.contextIds = normalizeArray(input.contextIds);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'documentData')) {
            this.documentData = cloneValue(input.documentData);
        }
        if (Object.prototype.hasOwnProperty.call(input, 'meta')) {
            this.meta = cloneValue(input.meta);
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

    getTitle() {
        return this.title;
    }

    getLifecycleState() {
        return this.lifecycleState;
    }

    getActiveContextId() {
        return this.activeContextId;
    }

    getActiveViewId() {
        return this.activeViewId;
    }

    getVersion() {
        return this.version;
    }

    isReadOnly() {
        return this.readOnly;
    }

    isDirty() {
        return this.dirty;
    }

    getContextIds() {
        return this.contextIds.slice();
    }

    getDocumentData() {
        return cloneValue(this.documentData);
    }

    getMeta() {
        return cloneValue(this.meta);
    }

    hasContext(contextId) {
        return this.contextIds.indexOf(contextId) !== -1;
    }

    attachContext(contextId) {
        let normalized = normalizeNullableString(contextId);
        if (normalized == null || this.hasContext(normalized)) {
            return false;
        }
        this.contextIds.push(normalized);
        if (this.activeContextId == null) {
            this.activeContextId = normalized;
        }
        return true;
    }

    detachContext(contextId) {
        let normalized = normalizeNullableString(contextId);
        if (normalized == null) {
            return false;
        }
        let index = this.contextIds.indexOf(normalized);
        if (index === -1) {
            return false;
        }
        this.contextIds.splice(index, 1);
        if (this.activeContextId === normalized) {
            this.activeContextId = this.contextIds.length > 0 ? this.contextIds[0] : null;
        }
        return true;
    }

    toJSON() {
        return {
            sessionId: this.sessionId,
            documentType: this.documentType,
            resourceRef: this.resourceRef,
            title: this.title,
            lifecycleState: this.lifecycleState,
            activeContextId: this.activeContextId,
            activeViewId: this.activeViewId,
            version: this.version,
            readOnly: this.readOnly,
            dirty: this.dirty,
            contextIds: this.getContextIds(),
            documentData: this.getDocumentData(),
            meta: this.getMeta()
        };
    }
}
