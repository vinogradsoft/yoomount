import LocalAsyncQueueTransport from "./LocalAsyncQueueTransport";
import WorkerQueueTransport from "./WorkerQueueTransport";

function resolveString(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function isQueueTransportLike(value = null) {
    return value != null
        && typeof value.postMessage === "function"
        && typeof value.addEventListener === "function"
        && typeof value.removeEventListener === "function";
}

export function createQueueTransport(config = null, {
    workerFactory = null
} = {}) {
    if (isQueueTransportLike(config)) {
        return config;
    }

    if (config == null) {
        return new LocalAsyncQueueTransport();
    }

    if (typeof config === "string") {
        return new WorkerQueueTransport({
            workerUrl: config,
            workerFactory: workerFactory
        });
    }

    if (typeof config !== "object") {
        throw new Error("Queue transport config must be an object, string, or transport instance");
    }

    let type = resolveString(config.type) || "local";
    if (type === "local") {
        return new LocalAsyncQueueTransport();
    }

    if (type === "worker") {
        return new WorkerQueueTransport({
            worker: isQueueTransportLike(config.worker) ? config.worker : config.worker || null,
            workerUrl: resolveString(config.url),
            workerFactory: workerFactory,
            terminateOnDispose: config.terminateOnDispose !== false
        });
    }

    throw new Error('Unsupported queue transport type "' + type + '"');
}

export default createQueueTransport;
