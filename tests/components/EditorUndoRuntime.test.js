import {describe, expect, it, vi} from "vitest";
import EditorUndoRuntime, {EDITOR_UNDO_ENTRY_TYPES} from "../../src/components/EditorUndoRuntime.js";
import Snapshot from "../../src/components/Snapshot.js";

describe("EditorUndoRuntime", () => {

    it("captures undo snapshots, appends event log entries and notifies change listeners", () => {
        let captured = new Snapshot(101, {title: "A1"}, "capture-a1");
        let historyRuntime = {
            captureOf: vi.fn(() => captured),
            getCurrentSnapshotOf: vi.fn(() => captured),
            canUndoOf: vi.fn(() => true),
            canRedoOf: vi.fn(() => false),
            sizeOf: vi.fn(() => 1)
        };
        let eventLogRuntime = {
            append: vi.fn()
        };
        let listener = {
            stateChanged: vi.fn()
        };
        let runtime = new EditorUndoRuntime({
            sessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a",
            historyRuntime,
            eventLogRuntime
        });
        runtime.addChangeListener(listener);

        let snapshot = runtime.capture({
            contextId: "ctx-1",
            state: {title: "A1"},
            messageKey: "capture-a1",
            time: 101
        });

        expect(snapshot).toBe(captured);
        expect(historyRuntime.captureOf).toHaveBeenCalledWith("ctx-1", {title: "A1"}, "capture-a1", 101);
        expect(eventLogRuntime.append).toHaveBeenCalledTimes(1);
        expect(eventLogRuntime.append.mock.calls[0][0]).toMatchObject({
            type: EDITOR_UNDO_ENTRY_TYPES.CAPTURE,
            sessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a",
            contextId: "ctx-1",
            snapshotTime: 101,
            snapshotMessageKey: "capture-a1"
        });
        expect(listener.stateChanged).toHaveBeenCalledWith({
            type: EDITOR_UNDO_ENTRY_TYPES.CAPTURE,
            sessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a",
            contextId: "ctx-1",
            snapshot: captured
        });
        expect(runtime.getPlanningContextDescriptor()).toEqual({
            documentSessionId: "sess-1",
            documentType: "template",
            resourceRef: "resource:a"
        });
        expect(runtime.getCurrentSnapshot({contextId: "ctx-1"})).toBe(captured);
        expect(runtime.canUndo({contextId: "ctx-1"})).toBe(true);
        expect(runtime.canRedo({contextId: "ctx-1"})).toBe(false);
        expect(runtime.size({contextId: "ctx-1"})).toBe(1);
    });

    it("resolves contextId from route or session manager and logs undo/redo operations", () => {
        let undoSnapshot = new Snapshot(102, {title: "A0"}, "undo-a0");
        let redoSnapshot = new Snapshot(103, {title: "A1"}, "redo-a1");
        let historyRuntime = {
            undoOf: vi.fn(() => undoSnapshot),
            redoOf: vi.fn(() => redoSnapshot)
        };
        let eventLogRuntime = {
            append: vi.fn()
        };
        let runtime = new EditorUndoRuntime({
            sessionId: "sess-2",
            historyRuntime,
            eventLogRuntime,
            sessionManager: {
                getSession(sessionId) {
                    expect(sessionId).toBe("sess-2");
                    return {
                        getActiveContextId() {
                            return "ctx-session";
                        }
                    };
                }
            }
        });

        let undoResult = runtime.undo(null, {
            route: {
                activeContextId: "ctx-route"
            }
        });
        let redoResult = runtime.redo();

        expect(historyRuntime.undoOf).toHaveBeenCalledWith("ctx-route");
        expect(historyRuntime.redoOf).toHaveBeenCalledWith("ctx-session");
        expect(undoResult).toBe(undoSnapshot);
        expect(redoResult).toBe(redoSnapshot);
        expect(eventLogRuntime.append).toHaveBeenNthCalledWith(1, expect.objectContaining({
            type: EDITOR_UNDO_ENTRY_TYPES.UNDO,
            contextId: "ctx-route"
        }));
        expect(eventLogRuntime.append).toHaveBeenNthCalledWith(2, expect.objectContaining({
            type: EDITOR_UNDO_ENTRY_TYPES.REDO,
            contextId: "ctx-session"
        }));
    });

    it("dispatches supported actions and returns null for unsupported ones", () => {
        let runtime = new EditorUndoRuntime({
            historyRuntime: {
                sizeOf: vi.fn(() => 7)
            }
        });
        vi.spyOn(runtime, "size");

        expect(runtime.dispatch("size", {contextId: "ctx-1"})).toBe(7);
        expect(runtime.size).toHaveBeenCalledWith({contextId: "ctx-1"}, {route: undefined});
        expect(runtime.dispatch("unknown", {})).toBe(null);
    });

});
