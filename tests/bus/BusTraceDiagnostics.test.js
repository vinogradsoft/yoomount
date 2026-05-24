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
        expect(diagnostics.summary).toEqual({
            totalRecords: 5,
            traced: 4,
            untraced: 1,
            chainCount: 1,
            uncorrelated: 1,
            warnings: 3,
            cycleCount: 0,
            orphanCount: 1,
            duplicateMessageIdCount: 1,
            repeatedSignatureCount: 0,
            repeatedSignatures: [],
            warningGroups: [{
                reason: "missing-causality",
                count: 1,
                indexes: [4],
                normalizedNames: ["NO_TRACE"],
                correlationIds: [],
                messageIds: [],
                causationIds: []
            }, {
                reason: "orphan-causation",
                count: 1,
                indexes: [2],
                normalizedNames: ["ORPHAN_FACT"],
                correlationIds: ["corr-1"],
                messageIds: ["msg-orphan"],
                causationIds: ["msg-missing"]
            }, {
                reason: "repeated-message-id",
                count: 1,
                indexes: [3],
                normalizedNames: ["DUPLICATE_FACT"],
                correlationIds: ["corr-1"],
                messageIds: ["msg-child"],
                causationIds: ["msg-root"]
            }]
        });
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

    it("summarizes repeated semantic signatures inside a correlation chain", () => {
        let diagnostics = createBusTraceDiagnostics([
            createRecord("PATCH_WIDTH", {
                messageId: "msg-width-1",
                correlationId: "corr-editor",
                source: {
                    pluginId: "WidthPanel",
                    instanceId: "widthPanel"
                },
                target: {
                    pluginId: "VectorEditor",
                    instanceId: "vectorEditor"
                }
            }, {
                room: "editor.vector.selection"
            }),
            createRecord("PATCH_WIDTH", {
                messageId: "msg-width-2",
                correlationId: "corr-editor",
                causationId: "msg-width-1",
                source: {
                    pluginId: "WidthPanel",
                    instanceId: "widthPanel"
                },
                target: {
                    pluginId: "VectorEditor",
                    instanceId: "vectorEditor"
                }
            }, {
                room: "editor.vector.selection"
            }),
            createRecord("PATCH_COLOR", {
                messageId: "msg-color-1",
                correlationId: "corr-editor",
                causationId: "msg-width-2",
                source: {
                    pluginId: "ColorPanel",
                    instanceId: "colorPanel"
                },
                target: {
                    pluginId: "VectorEditor",
                    instanceId: "vectorEditor"
                }
            }, {
                room: "editor.vector.selection"
            })
        ]);

        expect(diagnostics.chains[0]).toMatchObject({
            correlationId: "corr-editor",
            messageCount: 3,
            signatureCount: 2,
            repeatedSignatures: [{
                signature: expect.any(String),
                signatureDescriptor: {
                    name: "PATCH_WIDTH",
                    family: "command",
                    room: "editor.vector.selection",
                    source: {
                        pluginId: "WidthPanel",
                        instanceId: "widthPanel"
                    },
                    target: {
                        pluginId: "VectorEditor",
                        instanceId: "vectorEditor"
                    }
                },
                count: 2,
                indexes: [0, 1],
                messageIds: ["msg-width-1", "msg-width-2"]
            }]
        });
        expect(diagnostics.summary.repeatedSignatureCount).toBe(1);
        expect(diagnostics.summary.repeatedSignatures).toEqual([{
            correlationId: "corr-editor",
            signature: expect.any(String),
            signatureDescriptor: {
                name: "PATCH_WIDTH",
                family: "command",
                room: "editor.vector.selection",
                source: {
                    pluginId: "WidthPanel",
                    instanceId: "widthPanel"
                },
                target: {
                    pluginId: "VectorEditor",
                    instanceId: "vectorEditor"
                }
            },
            count: 2,
            indexes: [0, 1],
            messageIds: ["msg-width-1", "msg-width-2"]
        }]);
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
        expect(diagnostics.summary).toMatchObject({
            cycleCount: 1,
            orphanCount: 0,
            duplicateMessageIdCount: 0,
            warningGroups: [{
                reason: "causality-cycle",
                count: 1,
                indexes: [0],
                normalizedNames: ["A"],
                correlationIds: ["corr-cycle"],
                messageIds: ["msg-a", "msg-b"],
                causationIds: ["msg-b"]
            }]
        });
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
