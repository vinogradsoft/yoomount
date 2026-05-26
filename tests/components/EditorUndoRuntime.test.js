import {describe, expect, it, vi} from "vitest";
import BusRouter from "../../src/bus/BusRouter.js";
import EditorUndoRuntime, {EDITOR_UNDO_ENTRY_TYPES} from "../../src/components/EditorUndoRuntime.js";
import {
    EDITOR_UNDO_CAPTURE_SNAPSHOT,
    EDITOR_UNDO_COMMAND_FAMILY,
    EDITOR_UNDO_FACT_FAMILY,
    EDITOR_UNDO_SNAPSHOT_CAPTURED
} from "../../src/components/EditorUndoRuntimeIntentNames.js";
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

    it("accepts semantic capture commands through addressable owner routing", () => {
        let captured = new Snapshot(201, {title: "A1"}, "capture-a1");
        let alphaHistory = {
            captureOf: vi.fn(() => captured)
        };
        let bravoHistory = {
            captureOf: vi.fn()
        };
        let alpha = new EditorUndoRuntime({
            instanceId: "undo-alpha",
            room: "workspace.undo",
            historyRuntime: alphaHistory
        });
        let bravo = new EditorUndoRuntime({
            instanceId: "undo-bravo",
            room: "workspace.undo",
            historyRuntime: bravoHistory
        });
        let router = new BusRouter();

        router.registerPlugin(alpha);
        router.registerPlugin(bravo);

        expect(alpha.getTransportMessageDescriptors().accept[EDITOR_UNDO_CAPTURE_SNAPSHOT]).toMatchObject({
            family: EDITOR_UNDO_COMMAND_FAMILY,
            room: "workspace.undo",
            semantic: "semantic",
            transient: false,
            recordable: true,
            replayable: true
        });

        router.dispatch({
            name: EDITOR_UNDO_CAPTURE_SNAPSHOT,
            family: EDITOR_UNDO_COMMAND_FAMILY,
            room: "workspace.undo",
            meta: {
                target: {
                    pluginId: "EditorUndoRuntime",
                    instanceId: "undo-alpha"
                },
                contextId: "ctx-alpha",
                state: {
                    title: "A1"
                },
                messageKey: "capture-a1",
                time: 201
            }
        });

        expect(alphaHistory.captureOf).toHaveBeenCalledWith("ctx-alpha", {title: "A1"}, "capture-a1", 201);
        expect(bravoHistory.captureOf).not.toHaveBeenCalled();
    });

    it("rejects legacy undo command payload aliases", () => {
        let historyRuntime = {
            undoOf: vi.fn(),
            redoOf: vi.fn()
        };
        let runtime = new EditorUndoRuntime({
            historyRuntime,
            sessionManager: {
                getSession() {
                    return {
                        getActiveContextId() {
                            return "ctx-session";
                        }
                    };
                }
            }
        });

        expect(() => runtime.acceptCaptureSnapshot({
            meta: {
                payload: {
                    contextId: "ctx-1",
                    state: {}
                }
            }
        })).toThrow("EditorUndoRuntime command data must use direct meta fields or meta.snapshot");

        expect(() => runtime.acceptUndo({
            meta: {
                input: {
                    contextId: "ctx-1"
                }
            }
        })).toThrow("EditorUndoRuntime command data must use direct meta fields or meta.snapshot");

        expect(runtime.acceptCaptureSnapshot({})).toBe(false);
        expect(runtime.acceptUndo({})).toBe(false);
        expect(runtime.acceptRedo({})).toBe(false);
        expect(historyRuntime.undoOf).not.toHaveBeenCalled();
        expect(historyRuntime.redoOf).not.toHaveBeenCalled();
    });

    it("publishes serializable undo facts through transport sender without local listeners", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let captured = new Snapshot(301, {title: "A2"}, "capture-a2");
        let runtime = new EditorUndoRuntime({
            sessionId: "sess-facts",
            documentType: "template",
            resourceRef: "resource:facts",
            instanceId: "undo-facts",
            room: "workspace.undo",
            historyRuntime: {
                captureOf: vi.fn(() => captured)
            }
        });
        let router = new BusRouter();

        router.setSender(sender);
        router.registerPlugin(runtime);
        runtime.capture({
            contextId: "ctx-facts",
            state: {
                title: "A2"
            },
            messageKey: "capture-a2",
            time: 301
        });

        expect(runtime.getTransportMessageDescriptors().publish[EDITOR_UNDO_SNAPSHOT_CAPTURED]).toMatchObject({
            family: EDITOR_UNDO_FACT_FAMILY,
            room: "workspace.undo",
            semantic: "semantic",
            transient: false
        });
        expect(sender.sendMessage).toHaveBeenCalledTimes(1);
        expect(sender.sendMessage.mock.calls[0][0].body).toMatchObject({
            name: EDITOR_UNDO_SNAPSHOT_CAPTURED,
            family: EDITOR_UNDO_FACT_FAMILY,
            room: "workspace.undo",
            semantic: "semantic",
            transient: false,
            meta: {
                source: {
                    pluginId: "EditorUndoRuntime",
                    instanceId: "undo-facts"
                },
                type: EDITOR_UNDO_ENTRY_TYPES.CAPTURE,
                sessionId: "sess-facts",
                documentType: "template",
                resourceRef: "resource:facts",
                contextId: "ctx-facts",
                snapshot: {
                    snapshotTime: 301,
                    snapshotMessageKey: "capture-a2",
                    state: {
                        title: "A2"
                    }
                }
            }
        });
        expect(sender.sendMessage.mock.calls[0][0].body.meta.snapshot).not.toBe(captured);
    });

});
