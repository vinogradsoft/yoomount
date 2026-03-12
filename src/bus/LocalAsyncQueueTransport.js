export default class LocalAsyncQueueTransport {

    constructor() {
        this.listeners = new Set();
        this.queue = [];
        this.flushScheduled = false;
    }

    postMessage(message) {
        this.queue.push(message);
        this.scheduleFlush();
    }

    addEventListener(type, listener) {
        if (type !== "message" || typeof listener !== "function") {
            return false;
        }

        this.listeners.add(listener);
        return true;
    }

    removeEventListener(type, listener) {
        if (type !== "message" || typeof listener !== "function") {
            return false;
        }

        return this.listeners.delete(listener);
    }

    dispose() {
        this.queue = [];
        this.listeners.clear();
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

        while (this.queue.length > 0) {
            let message = this.queue.shift();
            this.dispatchMessage(message);
        }
    }

    dispatchMessage(message) {
        let event = {
            data: message
        };

        for (let listener of this.listeners) {
            listener(event);
        }
    }

}
