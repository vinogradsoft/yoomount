// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Table from "../../../src/components/Table.js";
import {
    resolveTableIntentDescriptor,
    TABLE_INTENT_FAMILY,
    TABLE_SELECT_CELL,
    TABLE_UPDATE_CELL
} from "../../../src/components/TableIntentNames.js";
import TableTransportAdapter from "../../../src/components/transport/TableTransportAdapter.js";

describe("TableTransportAdapter", () => {

    it("declares table operations as semantic commands", () => {
        [
            TABLE_SELECT_CELL,
            TABLE_UPDATE_CELL
        ].forEach((name) => {
            expect(resolveTableIntentDescriptor(name)).toEqual({
                family: TABLE_INTENT_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });

        let adapter = new TableTransportAdapter(new Table());
        [
            TABLE_SELECT_CELL,
            TABLE_UPDATE_CELL
        ].forEach((name) => {
            expect(adapter.getTransportMessageDescriptors().accept[name]).toMatchObject({
                family: "command",
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });
    });

    it("selects and updates cells through the root api", () => {
        let table = new Table({
            columns: ["name", "done"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    done: false
                }
            }]
        });
        let adapter = new TableTransportAdapter(table);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[TABLE_SELECT_CELL]({
            meta: {
                rowId: "alpha",
                columnId: "done"
            }
        })).toBe(true);
        expect(table.getSelectedCell()).toEqual({
            rowId: "alpha",
            columnId: "done"
        });

        expect(handlers[TABLE_UPDATE_CELL]({
            meta: {
                rowId: "alpha",
                columnId: "done",
                value: true
            }
        })).toBe(true);
        expect(table.getCellDescriptor("alpha", "done").value).toBe(true);

        expect(handlers[TABLE_SELECT_CELL]({
            meta: {
                rowId: "missing",
                columnId: "done"
            }
        })).toBe(false);
        expect(handlers[TABLE_UPDATE_CELL]({
            meta: {
                rowId: "alpha",
                columnId: "missing",
                value: false
            }
        })).toBe(false);
    });

    it("rejects non-canonical intent payload locations", () => {
        let table = new Table({
            columns: ["name", "done"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    done: false
                }
            }]
        });
        let adapter = new TableTransportAdapter(table);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[TABLE_SELECT_CELL]({
            payload: {
                rowId: "alpha",
                columnId: "done"
            }
        })).toBe(false);
        expect(handlers[TABLE_SELECT_CELL]({
            rowId: "alpha",
            columnId: "done"
        })).toBe(false);
        expect(handlers[TABLE_UPDATE_CELL]({
            payload: {
                rowId: "alpha",
                columnId: "done",
                value: true
            }
        })).toBe(false);
        expect(handlers[TABLE_UPDATE_CELL]({
            rowId: "alpha",
            columnId: "done",
            value: true
        })).toBe(false);
        expect(handlers[TABLE_UPDATE_CELL]({
            meta: {
                rowId: "alpha",
                columnId: "done"
            }
        })).toBe(false);
        expect(table.getSelectedCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "done").value).toBe(false);
    });
});
