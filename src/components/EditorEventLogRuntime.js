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

export default class EditorEventLogRuntime {

    constructor({sessionId = null, documentType = null, resourceRef = null} = {}) {
        this.sessionId = null;
        this.documentType = null;
        this.resourceRef = null;
        this.entries = [];
        this.cursor = -1;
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

    append(entry) {
        let normalizedEntry = cloneValue(entry);
        if (this.cursor < this.entries.length - 1) {
            this.entries = this.entries.slice(0, this.cursor + 1);
        }
        this.entries.push(normalizedEntry);
        this.cursor = this.entries.length - 1;
        return this.cursor;
    }

    getEntries() {
        let entries = [];
        for (let i = 0; i < this.entries.length; i++) {
            entries.push(cloneValue(this.entries[i]));
        }
        return entries;
    }

    getCursor() {
        return this.cursor;
    }

    getCurrentEntry() {
        if (this.cursor < 0 || this.cursor >= this.entries.length) {
            return null;
        }
        return cloneValue(this.entries[this.cursor]);
    }

    moveCursorTo(index) {
        if (!Number.isInteger(index) || index < -1 || index >= this.entries.length) {
            return false;
        }
        this.cursor = index;
        return true;
    }

    size() {
        return this.entries.length;
    }

    clear() {
        this.entries = [];
        this.cursor = -1;
    }
}
