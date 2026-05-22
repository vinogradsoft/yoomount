import {describe, expect, it} from "vitest";
import {
    createBusTraceDiagnostics,
    getBusTraceChain
} from "../../src/bus/BusTraceDiagnostics.js";

function createRecord(name, meta = {}, {
    phase = "send",
    family = "command",
    room = "workspace.trace"
} = {}) {
    return {
        phase: phase,
        normalizedName: name,
        family: family,
        room: room,
        raw: {
            head: "job",
            body: {
                name: name,
                family: family,
                room: room,
                meta: meta
            }
        }
    };
}

describe("BusTraceDiagnostics", () => {

    it("builds correlation chains and causation warnings from recorder records", () => {
        let records = [
            createRecord("ROOT_COMMAND", {
                messageId: "msg-root",
                correlationId: "corr-1",
                source: {
                    pluginId: "RootTool",
                    instanceId: "rootTool"
                }
            }),
            createRecord("CHILD_FACT", {
                messageId: "msg-child",
                correlationId: "corr-1",
                causationId: "msg-root",
                source: {
                    pluginId: "ChildTool",
                    instanceId: "childTool"
                }
            }, {
                family: "fact"
            }),
            createRecord("ORPHAN_FACT", {
                messageId: "msg-orphan",
                correlationId: "corr-1",
                causationId: "msg-missing"
            }, {
                family: "fact"
            }),
            createRecord("DUPLICATE_FACT", {
                messageId: "msg-child",
                correlationId: "corr-1",
                causationId: "msg-root"
            }, {
                family: "fact"
            }),
            {
                phase: "send",
                normalizedName: "NO_TRACE",
                raw: {
                    head: "job",
                    body: {
                        name: "NO_TRACE",
                        meta: {}
                    }
                }
            }
        ];

        let diagnostics = createBusTraceDiagnostics(records);

        expect(diagnostics.totalRecords).toBe(5);
        expect(diagnostics.tracedCount).toBe(4);
        expect(diagnostics.untracedCount).toBe(1);
        expect(diagnostics.chains).toHaveLength(1);
        expect(diagnostics.chains[0]).toMatchObject({
            correlationId: "corr-1",
            firstIndex: 0,
            messageCount: 4,
            rootMessageIds: ["msg-root"],
            orphanMessageIds: ["msg-orphan"],
            duplicateMessageIds: ["msg-child"],
            edges: [{
                fromMessageId: "msg-root",
                toMessageId: "msg-child",
                fromIndex: 0,
                toIndex: 1
            }, {
                fromMessageId: "msg-root",
                toMessageId: "msg-child",
                fromIndex: 0,
                toIndex: 3
            }]
        });
        expect(diagnostics.messages[1]).toMatchObject({
            index: 1,
            normalizedName: "CHILD_FACT",
            messageId: "msg-child",
            correlationId: "corr-1",
            causationId: "msg-root",
            parentIndex: 0,
            childIndexes: []
        });
        expect(diagnostics.messages[0].childIndexes).toEqual([1, 3]);
        expect(diagnostics.warnings).toEqual([
            expect.objectContaining({
                code: "repeated-message-id",
                index: 3,
                messageId: "msg-child",
                firstIndex: 1
            }),
            expect.objectContaining({
                code: "missing-causality",
                index: 4,
                normalizedName: "NO_TRACE"
            }),
            expect.objectContaining({
                code: "orphan-causation",
                index: 2,
                messageId: "msg-orphan",
                causationId: "msg-missing"
            })
        ]);
    });

    it("returns a single trace chain by correlation id", () => {
        let records = [
            createRecord("A", {
                messageId: "msg-a",
                correlationId: "corr-a"
            }),
            createRecord("B", {
                messageId: "msg-b",
                correlationId: "corr-b"
            })
        ];

        expect(getBusTraceChain(records, "corr-b")).toMatchObject({
            correlationId: "corr-b",
            messageCount: 1,
            rootMessageIds: ["msg-b"]
        });
        expect(getBusTraceChain(records, "missing")).toBe(null);
    });

    it("reports multi-message causality cycles", () => {
        let diagnostics = createBusTraceDiagnostics([
            createRecord("A", {
                messageId: "msg-a",
                correlationId: "corr-cycle",
                causationId: "msg-b"
            }),
            createRecord("B", {
                messageId: "msg-b",
                correlationId: "corr-cycle",
                causationId: "msg-a"
            })
        ]);

        expect(diagnostics.warnings).toEqual([
            expect.objectContaining({
                code: "causality-cycle",
                index: 0,
                messageId: "msg-a",
                cycleMessageIds: ["msg-a", "msg-b"],
                cycleIndexes: [0, 1]
            })
        ]);
        expect(diagnostics.messages[0]).toMatchObject({
            parentIndex: 1,
            childIndexes: [1]
        });
        expect(diagnostics.messages[1]).toMatchObject({
            parentIndex: 0,
            childIndexes: [0]
        });
    });

});
