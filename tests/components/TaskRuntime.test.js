import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../src/bus/BusRouter.js";
import TaskRuntime, {TASK_STATUSES} from "../../src/components/TaskRuntime.js";
import {
    TASK_RUNTIME_COMMAND_FAMILY,
    TASK_RUNTIME_FACT_FAMILY,
    TASK_RUNTIME_RUN_TASK,
    TASK_RUNTIME_TASK_COMPLETED,
    TASK_RUNTIME_TASK_QUEUED,
    TASK_RUNTIME_TASK_STARTED
} from "../../src/components/TaskRuntimeIntentNames.js";

describe("TaskRuntime", () => {

    it("runs synchronous tasks, merges route session data and emits lifecycle events", () => {
        let runtime = new TaskRuntime({
            sessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a"
        });
        let listener = {
            taskQueued: vi.fn(),
            taskStarted: vi.fn(),
            taskCompleted: vi.fn()
        };
        runtime.addListener(listener);
        runtime.registerHandler("build", ({task}) => ({
            echoedTaskType: task.taskType
        }));

        let result = runtime.run({
            taskType: "build",
            input: {value: 1}
        }, {
            route: {
                activeContextId: "ctx-1",
                activeViewId: "visual"
            }
        });

        expect(result).toMatchObject({
            taskType: "build",
            sessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a",
            activeContextId: "ctx-1",
            activeViewId: "visual",
            status: TASK_STATUSES.COMPLETED,
            progress: 100,
            output: {
                echoedTaskType: "build"
            }
        });
        expect(runtime.getActiveTasks()).toEqual([]);
        expect(runtime.getPlanningContextDescriptor()).toEqual({
            documentSessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a"
        });
        expect(listener.taskQueued).toHaveBeenCalledTimes(1);
        expect(listener.taskStarted).toHaveBeenCalledTimes(1);
        expect(listener.taskCompleted).toHaveBeenCalledTimes(1);
    });

    it("supports deferred progress/completion and normalizes progress bounds", () => {
        let runtime = new TaskRuntime();
        let listener = {
            taskProgress: vi.fn(),
            taskCompleted: vi.fn()
        };
        runtime.addListener(listener);
        runtime.registerHandler("deferred", ({controller}) => {
            controller.defer();
            controller.progress(101.6, {stage: "late"});
            return "ignored";
        });

        let queued = runtime.run({
            taskType: "deferred"
        });

        expect(queued.status).toBe(TASK_STATUSES.RUNNING);
        expect(queued.progress).toBe(100);
        expect(listener.taskProgress).toHaveBeenCalledTimes(1);

        let completed = runtime.completeTask(queued.taskId, {done: true});

        expect(completed).toMatchObject({
            taskId: queued.taskId,
            status: TASK_STATUSES.COMPLETED,
            progress: 100,
            output: {done: true}
        });
        expect(listener.taskCompleted).toHaveBeenCalledTimes(1);
    });

    it("handles async success and failure paths through registered handlers", async () => {
        let runtime = new TaskRuntime();
        runtime.registerHandler("async-ok", async () => "ok");
        runtime.registerHandler("async-fail", async () => {
            throw new Error("boom");
        });

        let okTask = await runtime.run({taskType: "async-ok"});
        let failedTask = await runtime.run({taskType: "async-fail"});

        expect(okTask.status).toBe(TASK_STATUSES.COMPLETED);
        expect(okTask.output).toBe("ok");
        expect(failedTask.status).toBe(TASK_STATUSES.FAILED);
        expect(failedTask.error).toEqual({
            code: "TASK_FAILED",
            message: "boom"
        });
    });

    it("cancels tasks, dispatches actions and rejects unknown handlers", () => {
        let runtime = new TaskRuntime();

        let unknown = runtime.dispatch("run", {
            taskType: "missing"
        });
        let cancelled = runtime.dispatch("cancel", {
            taskId: unknown.taskId,
            reason: "manual"
        });

        expect(unknown.status).toBe(TASK_STATUSES.FAILED);
        expect(unknown.error).toEqual({
            code: "UNKNOWN_TASK",
            message: "Unknown task \"missing\""
        });
        expect(cancelled.status).toBe(TASK_STATUSES.FAILED);
        expect(runtime.dispatch("unknown", {})).toBe(null);
    });

    it("accepts semantic run commands through addressable owner routing", () => {
        let alpha = new TaskRuntime({
            instanceId: "tasks-alpha",
            room: "workspace.tasks"
        });
        let bravo = new TaskRuntime({
            instanceId: "tasks-bravo",
            room: "workspace.tasks"
        });
        let router = new BusRouter();

        alpha.registerHandler("build", ({task}) => ({
            contextId: task.activeContextId,
            value: task.input.value
        }));
        bravo.registerHandler("build", () => ({
            ignored: true
        }));

        router.registerPlugin(alpha);
        router.registerPlugin(bravo);

        expect(alpha.getTransportMessageDescriptors().accept[TASK_RUNTIME_RUN_TASK]).toMatchObject({
            family: TASK_RUNTIME_COMMAND_FAMILY,
            room: "workspace.tasks",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });

        router.dispatch({
            name: TASK_RUNTIME_RUN_TASK,
            family: TASK_RUNTIME_COMMAND_FAMILY,
            room: "workspace.tasks",
            meta: {
                target: {
                    pluginId: "TaskRuntime",
                    instanceId: "tasks-alpha"
                },
                task: {
                    taskType: "build",
                    input: {
                        value: 7
                    }
                },
                route: {
                    activeContextId: "ctx-alpha",
                    activeViewId: "visual"
                }
            }
        });

        expect(alpha.getTasks()).toHaveLength(1);
        expect(alpha.getTasks()[0]).toMatchObject({
            taskType: "build",
            activeContextId: "ctx-alpha",
            activeViewId: "visual",
            status: TASK_STATUSES.COMPLETED,
            output: {
                contextId: "ctx-alpha",
                value: 7
            }
        });
        expect(bravo.getTasks()).toEqual([]);
    });

    it("rejects legacy task command payload aliases", () => {
        let runtime = new TaskRuntime();

        expect(() => runtime.acceptRunTask({
            meta: {
                payload: {
                    taskType: "build"
                }
            }
        })).toThrow("TaskRuntime command data must use meta.task");

        expect(() => runtime.acceptCancelTask({
            meta: {
                input: {
                    taskId: "task-1"
                }
            }
        })).toThrow("TaskRuntime command data must use meta.task");

        expect(runtime.acceptRunTask({
            meta: {}
        })).toBe(false);
        expect(runtime.getTasks()).toEqual([]);

        expect(runtime.acceptCancelTask({
            meta: {
                route: {
                    activeContextId: "ctx-1"
                }
            }
        })).toBe(false);
    });

    it("publishes task lifecycle facts through transport sender", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let runtime = new TaskRuntime({
            instanceId: "tasks-facts",
            room: "workspace.tasks"
        });
        let router = new BusRouter();

        router.setSender(sender);
        router.registerPlugin(runtime);
        runtime.registerHandler("build", () => ({
            ok: true
        }));

        runtime.run({
            taskType: "build"
        });

        expect(runtime.getTransportMessageDescriptors().publish[TASK_RUNTIME_TASK_COMPLETED]).toMatchObject({
            family: TASK_RUNTIME_FACT_FAMILY,
            room: "workspace.tasks",
            semantic: "semantic",
            transient: false
        });
        expect(sender.sendMessage.mock.calls.map((call) => call[0].body.name)).toEqual([
            TASK_RUNTIME_TASK_QUEUED,
            TASK_RUNTIME_TASK_STARTED,
            TASK_RUNTIME_TASK_COMPLETED
        ]);
        expect(sender.sendMessage.mock.calls[2][0].body).toMatchObject({
            name: TASK_RUNTIME_TASK_COMPLETED,
            family: TASK_RUNTIME_FACT_FAMILY,
            room: "workspace.tasks",
            semantic: "semantic",
            transient: false,
            meta: {
                source: {
                    pluginId: "TaskRuntime",
                    instanceId: "tasks-facts"
                },
                task: {
                    taskType: "build",
                    status: TASK_STATUSES.COMPLETED,
                    output: {
                        ok: true
                    }
                }
            }
        });
    });

});
