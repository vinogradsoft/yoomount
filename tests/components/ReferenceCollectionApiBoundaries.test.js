// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import List from "../../src/components/List.js";
import Table from "../../src/components/Table.js";
import Tree from "../../src/components/Tree.js";

describe("reference collection API boundaries", () => {

    it("exposes stable item lookup, selection checks, and selected descriptors on List", () => {
        let list = new List({
            items: [{
                id: "alpha",
                label: "Alpha"
            }, {
                id: "bravo",
                label: "Bravo",
                disabled: true
            }]
        });
        let sender = {
            sendMessage: vi.fn()
        };

        list.setRuntimeContract({
            pluginId: "List",
            instanceId: "boundaryList",
            room: "workspace.boundary.list"
        });
        list.setSender(sender);

        expect(list.getItems().map((item) => item.id)).toEqual(["alpha", "bravo"]);
        expect(list.getItemIndexById("alpha")).toBe(0);
        expect(list.getItemIndexById("missing")).toBe(-1);
        expect(list.hasItem("alpha")).toBe(true);
        expect(list.hasItem("missing")).toBe(false);
        expect(list.canSelectItemById("alpha")).toBe(true);
        expect(list.canSelectItemById("bravo")).toBe(false);
        expect(list.canSelectItemById("missing")).toBe(false);
        expect(list.requestSelectItem("bravo")).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();

        expect(list.selectItemById("alpha")).toBe(true);
        expect(list.isItemSelected("alpha")).toBe(true);
        expect(list.isItemSelected("bravo")).toBe(false);
        expect(list.getSelectedItemDescriptor()).toMatchObject({
            id: "alpha",
            selected: true
        });
    });

    it("exposes stable node lookup, selection checks, and selected descriptors on Tree", () => {
        let tree = new Tree({
            nodes: [{
                id: "root",
                label: "Root",
                children: [{
                    id: "child",
                    label: "Child"
                }, {
                    id: "locked",
                    label: "Locked",
                    disabled: true
                }]
            }]
        });
        let sender = {
            sendMessage: vi.fn()
        };

        tree.setRuntimeContract({
            pluginId: "Tree",
            instanceId: "boundaryTree",
            room: "workspace.boundary.tree"
        });
        tree.setSender(sender);

        expect(tree.hasNode("root")).toBe(true);
        expect(tree.hasNode("child")).toBe(true);
        expect(tree.hasNode("missing")).toBe(false);
        expect(tree.canSelectNodeById("child")).toBe(true);
        expect(tree.canSelectNodeById("locked")).toBe(false);
        expect(tree.canSelectNodeById("missing")).toBe(false);
        expect(tree.requestSelectNode("locked")).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();

        expect(tree.selectNodeById("child")).toBe(true);
        expect(tree.isNodeSelected("child")).toBe(true);
        expect(tree.isNodeSelected("root")).toBe(false);
        expect(tree.getSelectedNodeDescriptor()).toMatchObject({
            id: "child",
            parentId: "root",
            selected: true
        });
    });

    it("exposes stable column/row/cell lookup, selection checks, and selected descriptors on Table", () => {
        let table = new Table({
            columns: [{
                id: "name",
                label: "Name"
            }, {
                id: "locked",
                label: "Locked",
                disabled: true
            }],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    locked: "A"
                }
            }, {
                id: "bravo",
                disabled: true,
                cells: {
                    name: "Bravo",
                    locked: "B"
                }
            }]
        });
        let sender = {
            sendMessage: vi.fn()
        };

        table.setRuntimeContract({
            pluginId: "Table",
            instanceId: "boundaryTable",
            room: "workspace.boundary.table"
        });
        table.setSender(sender);

        expect(table.hasColumn("name")).toBe(true);
        expect(table.hasColumn("missing")).toBe(false);
        expect(table.hasRow("alpha")).toBe(true);
        expect(table.hasRow("missing")).toBe(false);
        expect(table.hasCell("alpha", "name")).toBe(true);
        expect(table.hasCell("alpha", "missing")).toBe(false);
        expect(table.getColumnDescriptorById("name")).toMatchObject({
            id: "name",
            columnIndex: 0
        });
        expect(table.getRowDescriptorById("alpha")).toMatchObject({
            id: "alpha",
            rowIndex: 0
        });
        expect(table.canSelectCell("alpha", "name")).toBe(true);
        expect(table.canSelectCell("alpha", "locked")).toBe(false);
        expect(table.canSelectCell("bravo", "name")).toBe(false);
        expect(table.canSelectCell("missing", "name")).toBe(false);
        expect(table.requestSelectCell("alpha", "locked")).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();

        expect(table.selectCell("alpha", "name")).toBe(true);
        expect(table.isCellSelected("alpha", "name")).toBe(true);
        expect(table.isCellSelected("alpha", "locked")).toBe(false);
        expect(table.getSelectedCellDescriptor()).toMatchObject({
            rowId: "alpha",
            columnId: "name",
            value: "Alpha",
            selected: true
        });
    });
});
