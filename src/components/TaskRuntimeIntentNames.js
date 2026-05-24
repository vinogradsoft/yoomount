import {createJobMessage} from "../bus/BusJobMessage";

export const TASK_RUNTIME_RUN_TASK = "TASK_RUNTIME_RUN_TASK";
export const TASK_RUNTIME_CANCEL_TASK = "TASK_RUNTIME_CANCEL_TASK";

export const TASK_RUNTIME_TASK_QUEUED = "TASK_RUNTIME_TASK_QUEUED";
export const TASK_RUNTIME_TASK_STARTED = "TASK_RUNTIME_TASK_STARTED";
export const TASK_RUNTIME_TASK_PROGRESS = "TASK_RUNTIME_TASK_PROGRESS";
export const TASK_RUNTIME_TASK_COMPLETED = "TASK_RUNTIME_TASK_COMPLETED";
export const TASK_RUNTIME_TASK_FAILED = "TASK_RUNTIME_TASK_FAILED";
export const TASK_RUNTIME_TASK_CANCELLED = "TASK_RUNTIME_TASK_CANCELLED";

export const TASK_RUNTIME_COMMAND_FAMILY = "command";
export const TASK_RUNTIME_FACT_FAMILY = "fact";
export const TASK_RUNTIME_MESSAGE_SEMANTIC = "semantic";

function createTaskRuntimeCommandDescriptor() {
    return Object.freeze({
        family: TASK_RUNTIME_COMMAND_FAMILY,
        semantic: TASK_RUNTIME_MESSAGE_SEMANTIC,
        transient: false,
        recordable: true,
        replayable: true
    });
}

function createTaskRuntimeFactDescriptor() {
    return Object.freeze({
        family: TASK_RUNTIME_FACT_FAMILY,
        semantic: TASK_RUNTIME_MESSAGE_SEMANTIC,
        transient: false
    });
}

export const TASK_RUNTIME_MESSAGE_DESCRIPTORS = Object.freeze({
    [TASK_RUNTIME_RUN_TASK]: createTaskRuntimeCommandDescriptor(),
    [TASK_RUNTIME_CANCEL_TASK]: createTaskRuntimeCommandDescriptor(),
    [TASK_RUNTIME_TASK_QUEUED]: createTaskRuntimeFactDescriptor(),
    [TASK_RUNTIME_TASK_STARTED]: createTaskRuntimeFactDescriptor(),
    [TASK_RUNTIME_TASK_PROGRESS]: createTaskRuntimeFactDescriptor(),
    [TASK_RUNTIME_TASK_COMPLETED]: createTaskRuntimeFactDescriptor(),
    [TASK_RUNTIME_TASK_FAILED]: createTaskRuntimeFactDescriptor(),
    [TASK_RUNTIME_TASK_CANCELLED]: createTaskRuntimeFactDescriptor()
});

export const TASK_RUNTIME_INTENTS = Object.freeze({
    RUN_TASK: TASK_RUNTIME_RUN_TASK,
    CANCEL_TASK: TASK_RUNTIME_CANCEL_TASK
});

export const TASK_RUNTIME_FACTS = Object.freeze({
    TASK_QUEUED: TASK_RUNTIME_TASK_QUEUED,
    TASK_STARTED: TASK_RUNTIME_TASK_STARTED,
    TASK_PROGRESS: TASK_RUNTIME_TASK_PROGRESS,
    TASK_COMPLETED: TASK_RUNTIME_TASK_COMPLETED,
    TASK_FAILED: TASK_RUNTIME_TASK_FAILED,
    TASK_CANCELLED: TASK_RUNTIME_TASK_CANCELLED
});

export function resolveTaskRuntimeMessageDescriptor(name = null) {
    return typeof name === "string" && Object.prototype.hasOwnProperty.call(TASK_RUNTIME_MESSAGE_DESCRIPTORS, name)
        ? TASK_RUNTIME_MESSAGE_DESCRIPTORS[name]
        : null;
}

export function createTaskRuntimeJobMessage(name, meta = undefined, options = {}) {
    let descriptor = resolveTaskRuntimeMessageDescriptor(name) || {};
    let semantic = typeof options.semantic === "string"
        ? options.semantic
        : descriptor.semantic;
    let transient = typeof options.transient === "boolean"
        ? options.transient
        : descriptor.transient;
    return createJobMessage(name, {
        meta: meta,
        family: descriptor.family,
        room: descriptor.room,
        semantic: semantic,
        transient: transient,
        priority: options.priority,
        sessionId: options.sessionId
    });
}
