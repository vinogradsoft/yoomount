function normalizeQueuedMessage(message) {
    if (message == null || typeof message !== "object") {
        return message;
    }

    if (message.body == null || typeof message.body !== "object" || Array.isArray(message.body)) {
        return message;
    }

    let body = Object.assign({}, message.body);
    if (!body.name && message.head) {
        body.name = message.head;
    }
    return body;
}

export default class LocalAsyncQueueTransport {

    constructor() {
        this.listeners = new Set();
        this.errorListeners = new Set();
        this.queue = [];
        this.flushScheduled = false;
    }

    postMessage(message) {
        this.queue.push(normalizeQueuedMessage(message));
        this.scheduleFlush();
    }

    addEventListener(type, listener) {
        if (typeof listener !== "function") {
            return false;
        }

        if (type === "message") {
            this.listeners.add(listener);
            return true;
        }

        if (type === "error") {
            this.errorListeners.add(listener);
            return true;
        }

        return false;
    }

    removeEventListener(type, listener) {
        if (typeof listener !== "function") {
            return false;
        }

        if (type === "message") {
            return this.listeners.delete(listener);
        }

        if (type === "error") {
            return this.errorListeners.delete(listener);
        }

        return false;
    }

    dispose() {
        this.queue = [];
        this.listeners.clear();
        this.errorListeners.clear();
        this.flushScheduled = false;
    }

    scheduleFlush() {
        if (this.flushScheduled) {
            return;
        }

        this.flushScheduled = true;
        setTimeout(() => this.flush(), 0);
    }

    flush() {
        this.flushScheduled = false;
        let errors = [];

        while (this.queue.length > 0) {
            let message = this.queue.shift();
            errors.push(...this.dispatchMessage(message));
        }

        for (let i = 0; i < errors.length; i++) {
            this.dispatchError(errors[i]);
        }
    }

    dispatchMessage(message) {
        let event = {
            data: message
        };
        let errors = [];

        for (let listener of this.listeners) {
            try {
                listener(event);
            } catch (error) {
                errors.push({
                    error: error,
                    data: message
                });
            }
        }

        return errors;
    }

    dispatchError(details) {
        let event = {
            error: details != null ? details.error : null,
            data: details != null ? details.data : null
        };

        if (this.errorListeners.size === 0) {
            this.throwAsync(event.error);
            return;
        }

        let listenerErrors = [];
        for (let listener of this.errorListeners) {
            try {
                listener(event);
            } catch (error) {
                listenerErrors.push(error);
            }
        }

        for (let i = 0; i < listenerErrors.length; i++) {
            this.throwAsync(listenerErrors[i]);
        }
    }

    throwAsync(error) {
        setTimeout(() => {
            throw error;
        }, 0);
    }

}
