import PlanningRemoteAdapter from "./PlanningRemoteAdapter";

const DEFAULT_CHANNEL = "yoomount-planning";
const DEFAULT_REQUEST_TYPE = "request-plan";
const DEFAULT_RESULT_TYPE = "plan-result";
const DEFAULT_ERROR_TYPE = "plan-error";

function isNonEmptyString(value) {
    return typeof value === "string" && value.length > 0;
}

function createPlanningError(code, message, extra = null) {
    let error = new Error(message);
    error.code = code;

    if (extra != null && typeof extra === "object") {
        Object.assign(error, extra);
    }

    return error;
}

function normalizeMessageEvent(event) {
    return event != null && event.data != null ? event.data : null;
}

function isPromiseLike(value) {
    return value != null && typeof value.then === "function";
}

export default class WorkerPlanningRemoteAdapter extends PlanningRemoteAdapter {

    constructor({
        worker = null,
        workerFactory = null,
        workerUrl = null,
        requestMapper = null,
        responseMapper = null,
        timeoutMs = 0,
        channel = DEFAULT_CHANNEL,
        requestType = DEFAULT_REQUEST_TYPE,
        resultType = DEFAULT_RESULT_TYPE,
        errorType = DEFAULT_ERROR_TYPE,
        terminateOnDispose = false
    } = {}) {
        super();
        this.worker = null;
        this.workerFactory = null;
        this.workerUrl = null;
        this.requestMapper = null;
        this.responseMapper = null;
        this.timeoutMs = 0;
        this.channel = DEFAULT_CHANNEL;
        this.requestType = DEFAULT_REQUEST_TYPE;
        this.resultType = DEFAULT_RESULT_TYPE;
        this.errorType = DEFAULT_ERROR_TYPE;
        this.terminateOnDispose = terminateOnDispose === true;
        this.pending = new Map();
        this.requestCounter = 0;
        this.handleWorkerMessage = this.onWorkerMessage.bind(this);
        this.handleWorkerError = this.onWorkerError.bind(this);

        this.setChannel(channel);
        this.setRequestType(requestType);
        this.setResultType(resultType);
        this.setErrorType(errorType);
        this.setTimeoutMs(timeoutMs);
        this.setRequestMapper(requestMapper);
        this.setResponseMapper(responseMapper);
        this.setWorkerFactory(workerFactory);
        this.setWorkerUrl(workerUrl);
        this.setWorker(worker);
    }

    setWorker(worker) {
        if (this.worker === worker) {
            return;
        }

        this.detachWorker(this.worker);
        this.worker = worker;
        this.attachWorker(this.worker);
    }

    getWorker() {
        return this.worker;
    }

    setWorkerFactory(workerFactory) {
        this.workerFactory = typeof workerFactory === "function" ? workerFactory : null;
    }

    getWorkerFactory() {
        return this.workerFactory;
    }

    setWorkerUrl(workerUrl) {
        this.workerUrl = isNonEmptyString(workerUrl) ? workerUrl : null;
    }

    getWorkerUrl() {
        return this.workerUrl;
    }

    setRequestMapper(requestMapper) {
        this.requestMapper = typeof requestMapper === "function" ? requestMapper : null;
    }

    getRequestMapper() {
        return this.requestMapper;
    }

    setResponseMapper(responseMapper) {
        this.responseMapper = typeof responseMapper === "function" ? responseMapper : null;
    }

    getResponseMapper() {
        return this.responseMapper;
    }

    setTimeoutMs(timeoutMs) {
        this.timeoutMs = Number.isInteger(timeoutMs) && timeoutMs > 0 ? timeoutMs : 0;
    }

    getTimeoutMs() {
        return this.timeoutMs;
    }

    setChannel(channel) {
        this.channel = isNonEmptyString(channel) ? channel : DEFAULT_CHANNEL;
    }

    getChannel() {
        return this.channel;
    }

    setRequestType(requestType) {
        this.requestType = isNonEmptyString(requestType) ? requestType : DEFAULT_REQUEST_TYPE;
    }

    getRequestType() {
        return this.requestType;
    }

    setResultType(resultType) {
        this.resultType = isNonEmptyString(resultType) ? resultType : DEFAULT_RESULT_TYPE;
    }

    getResultType() {
        return this.resultType;
    }

    setErrorType(errorType) {
        this.errorType = isNonEmptyString(errorType) ? errorType : DEFAULT_ERROR_TYPE;
    }

    getErrorType() {
        return this.errorType;
    }

    setTerminateOnDispose(terminateOnDispose) {
        this.terminateOnDispose = terminateOnDispose === true;
    }

    getTerminateOnDispose() {
        return this.terminateOnDispose;
    }

    attachWorker(worker) {
        if (worker == null || typeof worker.addEventListener !== "function") {
            return;
        }

        worker.addEventListener("message", this.handleWorkerMessage);
        worker.addEventListener("error", this.handleWorkerError);
    }

    detachWorker(worker) {
        if (worker == null || typeof worker.removeEventListener !== "function") {
            return;
        }

        worker.removeEventListener("message", this.handleWorkerMessage);
        worker.removeEventListener("error", this.handleWorkerError);
    }

    ensureWorker() {
        let worker = this.getWorker();
        if (worker != null) {
            return worker;
        }

        let workerFactory = this.getWorkerFactory();
        if (typeof workerFactory === "function") {
            worker = workerFactory();
        } else if (isNonEmptyString(this.getWorkerUrl()) && typeof Worker === "function") {
            worker = new Worker(this.getWorkerUrl());
            this.setTerminateOnDispose(true);
        } else {
            throw createPlanningError("PLANNING_REMOTE_WORKER_REQUIRED", "WorkerPlanningRemoteAdapter worker is not configured");
        }

        if (isPromiseLike(worker)) {
            throw createPlanningError("PLANNING_REMOTE_WORKER_ASYNC_UNSUPPORTED", "WorkerPlanningRemoteAdapter workerFactory must return a Worker synchronously");
        }

        this.setWorker(worker);
        return worker;
    }

    createRequestPayload(request, input = {}, plugin = null) {
        let requestMapper = this.getRequestMapper();
        if (typeof requestMapper === "function") {
            return requestMapper(request, input, plugin);
        }

        return {
            request: request
        };
    }

    createRequestEnvelope(request, input = {}, plugin = null) {
        let requestId = "planning-worker-" + Date.now() + "-" + (++this.requestCounter);
        return {
            channel: this.getChannel(),
            type: this.getRequestType(),
            requestId: requestId,
            payload: this.createRequestPayload(request, input, plugin)
        };
    }

    resolveWorkerError(message) {
        if (message != null && message.error != null) {
            let details = message.error;
            if (details instanceof Error) {
                return details;
            }

            if (typeof details === "object") {
                return createPlanningError(
                    isNonEmptyString(details.code) ? details.code : "PLANNING_REMOTE_WORKER_ERROR",
                    isNonEmptyString(details.message) ? details.message : "WorkerPlanningRemoteAdapter worker error",
                    details
                );
            }

            return createPlanningError("PLANNING_REMOTE_WORKER_ERROR", String(details));
        }

        return createPlanningError("PLANNING_REMOTE_WORKER_ERROR", "WorkerPlanningRemoteAdapter worker error");
    }

    mapWorkerResponse(message, request, input = {}, plugin = null) {
        let responseMapper = this.getResponseMapper();
        if (typeof responseMapper === "function") {
            return responseMapper(message, request, input, plugin);
        }

        return message != null && Object.prototype.hasOwnProperty.call(message, "payload")
            ? message.payload
            : message;
    }

    requestPlan(request, input = {}, plugin = null) {
        let worker = this.ensureWorker();
        if (worker == null || typeof worker.postMessage !== "function") {
            return Promise.reject(createPlanningError("PLANNING_REMOTE_WORKER_INVALID", "WorkerPlanningRemoteAdapter worker is invalid"));
        }

        let envelope = this.createRequestEnvelope(request, input, plugin);
        let timeoutMs = this.getTimeoutMs();
        let adapter = this;

        return new Promise(function (resolve, reject) {
            let timeoutRef = null;

            if (timeoutMs > 0) {
                timeoutRef = setTimeout(function () {
                    adapter.pending.delete(envelope.requestId);
                    reject(createPlanningError("PLANNING_REMOTE_TIMEOUT", "WorkerPlanningRemoteAdapter request timed out", {
                        timeoutMs: timeoutMs,
                        requestId: envelope.requestId
                    }));
                }, timeoutMs);
            }

            adapter.pending.set(envelope.requestId, {
                request: request,
                input: input,
                plugin: plugin,
                resolve(resultMessage) {
                    if (timeoutRef != null) {
                        clearTimeout(timeoutRef);
                    }
                    try {
                        resolve(adapter.mapWorkerResponse(resultMessage, request, input, plugin));
                    } catch (error) {
                        reject(error);
                    }
                },
                reject(error) {
                    if (timeoutRef != null) {
                        clearTimeout(timeoutRef);
                    }
                    reject(error);
                }
            });

            try {
                worker.postMessage(envelope);
            } catch (error) {
                adapter.pending.delete(envelope.requestId);
                if (timeoutRef != null) {
                    clearTimeout(timeoutRef);
                }
                reject(error);
            }
        });
    }

    onWorkerMessage(event) {
        let message = normalizeMessageEvent(event);
        if (message == null || message.channel !== this.getChannel() || !isNonEmptyString(message.requestId)) {
            return;
        }

        let pending = this.pending.get(message.requestId);
        if (pending == null) {
            return;
        }

        if (message.type === this.getResultType()) {
            this.pending.delete(message.requestId);
            pending.resolve(message);
            return;
        }

        if (message.type === this.getErrorType()) {
            this.pending.delete(message.requestId);
            pending.reject(this.resolveWorkerError(message));
        }
    }

    onWorkerError(event) {
        if (this.pending.size === 0) {
            return;
        }

        let message = event != null && isNonEmptyString(event.message)
            ? event.message
            : "WorkerPlanningRemoteAdapter worker execution failed";
        let error = createPlanningError("PLANNING_REMOTE_WORKER_RUNTIME_ERROR", message, {
            filename: event != null && isNonEmptyString(event.filename) ? event.filename : null,
            lineno: event != null && Number.isInteger(event.lineno) ? event.lineno : null,
            colno: event != null && Number.isInteger(event.colno) ? event.colno : null
        });
        let pendingEntries = Array.from(this.pending.values());
        this.pending.clear();

        pendingEntries.forEach(function (entry) {
            entry.reject(error);
        });
    }

    dispose() {
        let worker = this.getWorker();
        let pendingEntries = Array.from(this.pending.values());
        this.pending.clear();

        pendingEntries.forEach(function (entry) {
            entry.reject(createPlanningError("PLANNING_REMOTE_DISPOSED", "WorkerPlanningRemoteAdapter was disposed"));
        });

        this.detachWorker(worker);

        if (worker != null && this.getTerminateOnDispose() && typeof worker.terminate === "function") {
            worker.terminate();
        }

        this.worker = null;
    }
}
