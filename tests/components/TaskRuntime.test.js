import {describe, expect, it, vi} from "vitest";
import TaskRuntime, {TASK_STATUSES} from "../../src/components/TaskRuntime.js";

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

});
