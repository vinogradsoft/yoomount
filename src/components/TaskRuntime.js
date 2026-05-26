import {normalizeRuntimeTransportDescriptors} from "../bus/RuntimePluginContract";
import {
    createTaskRuntimeJobMessage,
    resolveTaskRuntimeMessageDescriptor,
    TASK_RUNTIME_CANCEL_TASK,
    TASK_RUNTIME_RUN_TASK,
    TASK_RUNTIME_TASK_CANCELLED,
    TASK_RUNTIME_TASK_COMPLETED,
    TASK_RUNTIME_TASK_FAILED,
    TASK_RUNTIME_TASK_PROGRESS,
    TASK_RUNTIME_TASK_QUEUED,
    TASK_RUNTIME_TASK_STARTED
} from "./TaskRuntimeIntentNames";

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

export const TASK_STATUSES = Object.freeze({
    QUEUED: 'queued',
    RUNNING: 'running',
    COMPLETED: 'completed',
    FAILED: 'failed',
    CANCELLED: 'cancelled'
});

const TASK_RUNTIME_EVENT_MESSAGES = Object.freeze({
    taskQueued: TASK_RUNTIME_TASK_QUEUED,
    taskStarted: TASK_RUNTIME_TASK_STARTED,
    taskProgress: TASK_RUNTIME_TASK_PROGRESS,
    taskCompleted: TASK_RUNTIME_TASK_COMPLETED,
    taskFailed: TASK_RUNTIME_TASK_FAILED,
    taskCancelled: TASK_RUNTIME_TASK_CANCELLED
});

function resolveObject(value) {
    return value != null && typeof value === 'object' && !Array.isArray(value)
        ? value
        : null;
}

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function assertTaskCommandMetadataContract(meta) {
    if (hasOwn(meta, 'payload') || hasOwn(meta, 'input')) {
        throw new Error('TaskRuntime command data must use meta.task; meta.payload/meta.input are not supported');
    }
}

export default class TaskRuntime {

    constructor({
        sessionId = null,
        documentType = null,
        resourceRef = null,
        pluginId = 'TaskRuntime',
        instanceId = null,
        room = null
    } = {}) {
        this.pluginId = normalizeNullableString(pluginId) || 'TaskRuntime';
        this.instanceId = normalizeNullableString(instanceId);
        this.runtimeRoom = normalizeNullableString(room);
        this.sender = null;
        this.sessionId = null;
        this.documentType = null;
        this.resourceRef = null;
        this.handlers = new Map();
        this.listeners = [];
        this.taskOrder = [];
        this.taskMap = new Map();
        this.updateSession({
            sessionId: sessionId,
            documentType: documentType,
            resourceRef: resourceRef
        });
    }

    getPluginId() {
        return this.pluginId;
    }

    getName() {
        return this.getInstanceId() || this.getPluginId();
    }

    getInstanceId() {
        return this.instanceId;
    }

    getType() {
        return 'hidden';
    }

    getRuntimeRoom() {
        return this.runtimeRoom;
    }

    setSender(sender) {
        this.sender = sender || null;
    }

    getSender() {
        return this.sender;
    }

    getDefaultRuntimeProfile() {
        return 'always-active';
    }

    getSupportedRuntimeProfiles() {
        return ['always-active'];
    }

    getTransportMessageDescriptors() {
        return normalizeRuntimeTransportDescriptors({
            accept: {
                [TASK_RUNTIME_RUN_TASK]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_RUN_TASK),
                [TASK_RUNTIME_CANCEL_TASK]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_CANCEL_TASK)
            },
            publish: {
                [TASK_RUNTIME_TASK_QUEUED]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_TASK_QUEUED),
                [TASK_RUNTIME_TASK_STARTED]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_TASK_STARTED),
                [TASK_RUNTIME_TASK_PROGRESS]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_TASK_PROGRESS),
                [TASK_RUNTIME_TASK_COMPLETED]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_TASK_COMPLETED),
                [TASK_RUNTIME_TASK_FAILED]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_TASK_FAILED),
                [TASK_RUNTIME_TASK_CANCELLED]: resolveTaskRuntimeMessageDescriptor(TASK_RUNTIME_TASK_CANCELLED)
            },
            subscribe: {}
        }, {
            room: this.getRuntimeRoom()
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [TASK_RUNTIME_RUN_TASK]: this.acceptRunTask,
                [TASK_RUNTIME_CANCEL_TASK]: this.acceptCancelTask
            },
            subscribe: {}
        };
    }

    acceptRunTask(event) {
        let payload = this.resolveTaskIntentPayload(event);
        if (payload == null) {
            return false;
        }
        this.run(payload, {
            route: this.resolveTaskIntentRoute(event)
        });
        return true;
    }

    acceptCancelTask(event) {
        let payload = this.resolveTaskIntentPayload(event);
        if (payload == null) {
            return false;
        }
        let taskId = payload != null && typeof payload === 'object'
            ? payload.taskId
            : payload;
        let reason = payload != null && typeof payload === 'object'
            ? payload.reason
            : null;
        return this.cancelTask(taskId, reason) != null;
    }

    resolveTaskIntentPayload(event = null) {
        let meta = resolveObject(event != null ? event.meta : null);
        if (meta == null) {
            return null;
        }
        assertTaskCommandMetadataContract(meta);
        return resolveObject(meta.task);
    }

    resolveTaskIntentRoute(event = null) {
        let meta = resolveObject(event != null ? event.meta : null);
        let explicitRoute = resolveObject(meta != null ? meta.route : null);
        let source = explicitRoute || meta || {};
        return {
            sessionId: normalizeNullableString(source.sessionId),
            documentType: normalizeNullableString(source.documentType),
            activeContextId: normalizeNullableString(source.activeContextId),
            activeViewId: normalizeNullableString(source.activeViewId)
        };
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

    getPlanningContextDescriptor() {
        return {
            documentSessionId: this.getSessionId(),
            documentType: this.getDocumentType(),
            resourceRef: this.getResourceRef()
        };
    }

    registerHandler(taskType, handler) {
        let normalizedTaskType = normalizeNullableString(taskType);
        if (normalizedTaskType == null || typeof handler !== 'function') {
            return false;
        }

        this.handlers.set(normalizedTaskType, handler);
        return true;
    }

    unregisterHandler(taskType) {
        let normalizedTaskType = normalizeNullableString(taskType);
        if (normalizedTaskType == null) {
            return false;
        }
        return this.handlers.delete(normalizedTaskType);
    }

    hasHandler(taskType) {
        let normalizedTaskType = normalizeNullableString(taskType);
        if (normalizedTaskType == null) {
            return false;
        }
        return this.handlers.has(normalizedTaskType);
    }

    listHandlers() {
        return Array.from(this.handlers.keys());
    }

    addListener(listener) {
        if (listener == null || this.listeners.indexOf(listener) !== -1) {
            return false;
        }
        this.listeners.push(listener);
        return true;
    }

    removeListener(listener) {
        let index = this.listeners.indexOf(listener);
        if (index === -1) {
            return false;
        }
        this.listeners.splice(index, 1);
        return true;
    }

    getTask(taskId) {
        let normalizedTaskId = normalizeNullableString(taskId);
        if (normalizedTaskId == null) {
            return null;
        }
        let task = this.taskMap.get(normalizedTaskId);
        return task != null ? cloneValue(task) : null;
    }

    getTasks() {
        let tasks = [];
        for (let i = 0; i < this.taskOrder.length; i++) {
            let taskId = this.taskOrder[i];
            let task = this.taskMap.get(taskId);
            if (task != null) {
                tasks.push(cloneValue(task));
            }
        }
        return tasks;
    }

    getActiveTasks() {
        return this.getTasks().filter((task) => task.status === TASK_STATUSES.QUEUED || task.status === TASK_STATUSES.RUNNING);
    }

    size() {
        return this.taskOrder.length;
    }

    clear() {
        this.taskOrder = [];
        this.taskMap = new Map();
    }

    dispatch(actionName, payload, route) {
        let normalizedActionName = normalizeNullableString(actionName);
        if (normalizedActionName === 'run') {
            return this.run(payload, {route: route});
        }
        if (normalizedActionName === 'cancel') {
            let taskId = payload != null && typeof payload === 'object' ? payload.taskId : payload;
            let reason = payload != null && typeof payload === 'object' ? payload.reason : null;
            return this.cancelTask(taskId, reason);
        }
        return null;
    }

    run(taskInput, {route = null} = {}) {
        let task = this.createTask(taskInput, route);
        this.storeTask(task);
        this.emit('taskQueued', task);
        this.setTaskStatus(task.taskId, TASK_STATUSES.RUNNING);
        this.emit('taskStarted', this.getTask(task.taskId));

        let handler = this.handlers.get(task.taskType) || null;
        if (handler == null) {
            return this.failTask(task.taskId, {
                code: 'UNKNOWN_TASK',
                message: 'Unknown task "' + task.taskType + '"'
            });
        }

        let controller = this.createController(task.taskId);

        try {
            let output = handler({
                task: this.getTask(task.taskId),
                route: route,
                runtime: this,
                controller: controller
            });

            if (controller.isDeferred()) {
                return this.getTask(task.taskId);
            }

            if (output != null && typeof output.then === 'function') {
                return output.then((result) => {
                    if (controller.isDeferred()) {
                        return this.getTask(task.taskId);
                    }
                    return this.completeTask(task.taskId, result);
                }).catch((error) => {
                    if (controller.isDeferred()) {
                        return this.getTask(task.taskId);
                    }
                    return this.failTask(task.taskId, {
                        code: 'TASK_FAILED',
                        message: String(error != null && error.message ? error.message : error)
                    });
                });
            }

            return this.completeTask(task.taskId, output);
        } catch (error) {
            return this.failTask(task.taskId, {
                code: 'TASK_FAILED',
                message: String(error != null && error.message ? error.message : error)
            });
        }
    }

    cancelTask(taskId, reason = null) {
        let task = this.taskMap.get(taskId) || null;
        if (task == null || !this.canTransition(task.status)) {
            return task != null ? cloneValue(task) : null;
        }

        task.status = TASK_STATUSES.CANCELLED;
        task.finishedAt = new Date().toISOString();
        task.error = {
            code: 'TASK_CANCELLED',
            message: normalizeNullableString(reason) || 'cancelled'
        };
        this.emit('taskCancelled', cloneValue(task));
        return cloneValue(task);
    }

    setTaskProgress(taskId, progress, meta = null) {
        let task = this.taskMap.get(taskId) || null;
        if (task == null || !this.canTransition(task.status)) {
            return null;
        }

        task.progress = this.normalizeProgress(progress);
        task.progressMeta = cloneValue(meta);
        this.emit('taskProgress', cloneValue(task));
        return cloneValue(task);
    }

    completeTask(taskId, output = null) {
        let task = this.taskMap.get(taskId) || null;
        if (task == null || !this.canTransition(task.status)) {
            return task != null ? cloneValue(task) : null;
        }

        task.status = TASK_STATUSES.COMPLETED;
        task.progress = 100;
        task.output = cloneValue(output);
        task.finishedAt = new Date().toISOString();
        this.emit('taskCompleted', cloneValue(task));
        return cloneValue(task);
    }

    failTask(taskId, errorInput = null) {
        let task = this.taskMap.get(taskId) || null;
        if (task == null || !this.canTransition(task.status)) {
            return task != null ? cloneValue(task) : null;
        }

        task.status = TASK_STATUSES.FAILED;
        task.finishedAt = new Date().toISOString();
        task.error = this.normalizeError(errorInput);
        this.emit('taskFailed', cloneValue(task));
        return cloneValue(task);
    }

    createController(taskId) {
        let deferred = false;

        return {
            defer() {
                deferred = true;
                return true;
            },
            isDeferred() {
                return deferred;
            },
            progress: (progress, meta = null) => this.setTaskProgress(taskId, progress, meta),
            complete: (output = null) => this.completeTask(taskId, output),
            fail: (errorInput = null) => this.failTask(taskId, errorInput),
            cancel: (reason = null) => this.cancelTask(taskId, reason)
        };
    }

    createTask(taskInput, route) {
        let input = taskInput != null && typeof taskInput === 'object' ? taskInput : {};
        let meta = input.meta != null && typeof input.meta === 'object' ? cloneValue(input.meta) : {};
        let routeSessionId = route != null ? normalizeNullableString(route.sessionId) : null;
        let routeDocumentType = route != null ? normalizeNullableString(route.documentType) : null;
        let routeActiveContextId = route != null ? normalizeNullableString(route.activeContextId) : null;
        let routeActiveViewId = route != null ? normalizeNullableString(route.activeViewId) : null;

        if (meta.sessionId == null && routeSessionId != null) {
            meta.sessionId = routeSessionId;
        }
        if (meta.documentType == null && routeDocumentType != null) {
            meta.documentType = routeDocumentType;
        }
        if (meta.activeContextId == null && routeActiveContextId != null) {
            meta.activeContextId = routeActiveContextId;
        }
        if (meta.activeViewId == null && routeActiveViewId != null) {
            meta.activeViewId = routeActiveViewId;
        }

        return {
            taskId: normalizeNullableString(input.taskId) || this.createTaskId(),
            taskType: normalizeNullableString(input.taskType) || normalizeNullableString(input.type) || 'unknown',
            sessionId: meta.sessionId || this.sessionId,
            documentType: meta.documentType || this.documentType,
            resourceRef: this.resourceRef,
            activeContextId: meta.activeContextId || null,
            activeViewId: meta.activeViewId || null,
            status: TASK_STATUSES.QUEUED,
            progress: 0,
            progressMeta: null,
            input: cloneValue(input.input),
            inputRef: cloneValue(input.inputRef),
            output: null,
            error: null,
            meta: meta,
            startedAt: new Date().toISOString(),
            finishedAt: null
        };
    }

    storeTask(task) {
        this.taskOrder.push(task.taskId);
        this.taskMap.set(task.taskId, cloneValue(task));
    }

    setTaskStatus(taskId, status) {
        let task = this.taskMap.get(taskId) || null;
        if (task == null) {
            return null;
        }
        task.status = status;
        return cloneValue(task);
    }

    canTransition(status) {
        return status === TASK_STATUSES.QUEUED || status === TASK_STATUSES.RUNNING;
    }

    createTaskId() {
        return 'task-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 8);
    }

    normalizeProgress(progress) {
        if (typeof progress !== 'number' || !Number.isFinite(progress)) {
            return 0;
        }
        if (progress < 0) {
            return 0;
        }
        if (progress > 100) {
            return 100;
        }
        return Math.round(progress);
    }

    normalizeError(errorInput) {
        if (errorInput != null && typeof errorInput === 'object') {
            return {
                code: normalizeNullableString(errorInput.code) || 'TASK_FAILED',
                message: typeof errorInput.message === 'string' ? errorInput.message : 'Task failed'
            };
        }

        return {
            code: 'TASK_FAILED',
            message: typeof errorInput === 'string' && errorInput.length > 0 ? errorInput : 'Task failed'
        };
    }

    emit(methodName, payload) {
        for (let i = 0; i < this.listeners.length; i++) {
            let listener = this.listeners[i];
            if (listener != null && typeof listener[methodName] === 'function') {
                listener[methodName](cloneValue(payload));
            }
        }
        this.emitTransportFact(methodName, payload);
    }

    emitTransportFact(methodName, payload) {
        let messageName = TASK_RUNTIME_EVENT_MESSAGES[methodName] || null;
        let sender = this.getSender();
        if (messageName == null || sender == null || typeof sender.sendMessage !== 'function') {
            return false;
        }

        sender.sendMessage(createTaskRuntimeJobMessage(messageName, {
            task: cloneValue(payload)
        }, {
            priority: 1
        }));
        return true;
    }
}
