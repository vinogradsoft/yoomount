function resolveWorkerFactory(workerFactory = null) {
    if (typeof workerFactory === "function") {
        return workerFactory;
    }

    return (workerUrl) => new Worker(workerUrl);
}

export default class WorkerQueueTransport {

    constructor({
        worker = null,
        workerUrl = null,
        workerFactory = null,
        terminateOnDispose = true
    } = {}) {
        this.worker = worker;
        this.workerUrl = typeof workerUrl === "string" && workerUrl.length > 0
            ? workerUrl
            : null;
        this.workerFactory = resolveWorkerFactory(workerFactory);
        this.terminateOnDispose = terminateOnDispose !== false;
        this.initialized = false;
    }

    postMessage(message) {
        this.ensureWorker().postMessage(message);
    }

    addEventListener(type, listener, options) {
        this.ensureWorker().addEventListener(type, listener, options);
    }

    removeEventListener(type, listener, options) {
        let worker = this.worker;
        if (worker == null || typeof worker.removeEventListener !== "function") {
            return false;
        }

        worker.removeEventListener(type, listener, options);
        return true;
    }

    dispose() {
        let worker = this.worker;
        if (worker == null) {
            return false;
        }

        if (this.terminateOnDispose && typeof worker.terminate === "function") {
            worker.terminate();
        }

        this.worker = null;
        this.initialized = false;
        return true;
    }

    ensureWorker() {
        if (this.worker != null) {
            return this.worker;
        }

        if (this.workerUrl == null) {
            throw new Error("WorkerQueueTransport requires workerUrl");
        }

        this.worker = this.workerFactory(this.workerUrl);
        this.initialized = true;
        return this.worker;
    }

}
