import {describe, expect, it} from "vitest";
import DataManager from "../../src/components/DataManager.js";
import MemoryDataManager from "../../src/components/MemoryDataManager.js";
import SnapshotHistoryRuntime from "../../src/components/SnapshotHistoryRuntime.js";

function createHistoryRuntime() {
    let dataManager = new DataManager({
        createManager() {
            return new MemoryDataManager({limit: 10});
        }
    });
    return new SnapshotHistoryRuntime(dataManager);
}

describe("SnapshotHistoryRuntime", () => {

    it("captures, undoes and redoes snapshots per context through the data manager owner", () => {
        let runtime = createHistoryRuntime();

        expect(runtime.openContext("ctx-a")).toBe(true);
        let snapshotA1 = runtime.capture({title: "A1"}, "a1", 101);
        let snapshotA2 = runtime.capture({title: "A2"}, "a2", 102);

        expect(snapshotA1.getTime()).toBe(101);
        expect(snapshotA2.getMessageKey()).toBe("a2");
        expect(runtime.canUndo()).toBe(true);
        expect(runtime.undo().getState()).toEqual({title: "A1"});
        expect(runtime.canRedo()).toBe(true);
        expect(runtime.redo().getState()).toEqual({title: "A2"});
        expect(runtime.size()).toBe(2);
    });

    it("isolates snapshot history by context and restores the previous context after withContext operations", () => {
        let runtime = createHistoryRuntime();

        runtime.openContext("ctx-a");
        runtime.capture({title: "A1"}, "a1", 101);
        runtime.openContext("ctx-b");
        runtime.capture({title: "B1"}, "b1", 201);

        expect(runtime.getCurrentContextId()).toBe("ctx-b");
        expect(runtime.getCurrentSnapshotOf("ctx-a").getState()).toEqual({title: "A1"});
        expect(runtime.getCurrentContextId()).toBe("ctx-b");
        expect(runtime.captureOf("ctx-a", {title: "A2"}, "a2", 102).getState()).toEqual({title: "A2"});
        expect(runtime.getCurrentContextId()).toBe("ctx-b");
        expect(runtime.sizeOf("ctx-a")).toBe(2);
        expect(runtime.sizeOf("ctx-b")).toBe(1);
        expect(runtime.closeContext("ctx-a")).toBe(true);
        expect(runtime.getCurrentSnapshotOf("ctx-a")).toBe(null);
    });

});
