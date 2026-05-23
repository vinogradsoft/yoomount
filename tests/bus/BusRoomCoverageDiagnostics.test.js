import {describe, expect, it} from "vitest";
import {createBusRoomCoverage} from "../../src/bus/BusRoomCoverageDiagnostics.js";

describe("BusRoomCoverageDiagnostics", () => {

    it("summarizes scoped and unscoped room coverage", () => {
        expect(createBusRoomCoverage([{
            room: "workspace.document"
        }, {
            room: "workspace.document.child"
        }, {
            room: "workspace.document"
        }, {
            room: ""
        }, null])).toEqual({
            count: 5,
            roomCount: 2,
            unscopedCount: 2,
            rooms: [{
                room: "workspace.document",
                count: 2
            }, {
                room: "workspace.document.child",
                count: 1
            }]
        });
    });

    it("treats non-array input as empty coverage", () => {
        expect(createBusRoomCoverage(null)).toEqual({
            count: 0,
            roomCount: 0,
            unscopedCount: 0,
            rooms: []
        });
    });

});
