function normalizeNullableString(value) {
    return typeof value === 'string' && value.length > 0 ? value : null;
}

export default class EditorCommandRegistry {

    constructor() {
        this.handlers = new Map();
    }

    register(commandType, handler) {
        let normalizedCommandType = normalizeNullableString(commandType);
        if (normalizedCommandType == null || typeof handler !== 'function') {
            return false;
        }

        this.handlers.set(normalizedCommandType, handler);
        return true;
    }

    unregister(commandType) {
        let normalizedCommandType = normalizeNullableString(commandType);
        if (normalizedCommandType == null) {
            return false;
        }
        return this.handlers.delete(normalizedCommandType);
    }

    has(commandType) {
        let normalizedCommandType = normalizeNullableString(commandType);
        if (normalizedCommandType == null) {
            return false;
        }
        return this.handlers.has(normalizedCommandType);
    }

    get(commandType) {
        let normalizedCommandType = normalizeNullableString(commandType);
        if (normalizedCommandType == null) {
            return null;
        }
        return this.handlers.get(normalizedCommandType) || null;
    }

    list() {
        return Array.from(this.handlers.keys());
    }

    clear() {
        this.handlers.clear();
    }
}
