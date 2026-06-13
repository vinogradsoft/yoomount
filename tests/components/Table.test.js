// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Table from "../../src/components/Table.js";
import {
    TABLE_SELECT_CELL,
    TABLE_UPDATE_CELL
} from "../../src/components/TableIntentNames.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

function getCellElements(table) {
    return Array.from(table.getHtml().get().querySelectorAll('[data-ym-role="table-cell"]'));
}

describe("Table", () => {

    it("keeps tabular state in the model and renders DOM cells without child components", () => {
        let table = new Table({
            columns: [{
                id: "name",
                label: "Name"
            }, {
                id: "done",
                label: "Done"
            }],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    done: false
                }
            }, {
                id: "bravo",
                cells: {
                    name: "Bravo",
                    done: true
                }
            }]
        });

        expect(table.getColumnDescriptors()).toMatchObject([{
            id: "name",
            label: "Name",
            columnIndex: 0
        }, {
            id: "done",
            label: "Done",
            columnIndex: 1
        }]);
        expect(table.getRowDescriptors()[0]).toMatchObject({
            id: "alpha",
            rowIndex: 0,
            cells: [{
                rowId: "alpha",
                columnId: "name",
                value: "Alpha"
            }, {
                rowId: "alpha",
                columnId: "done",
                value: false
            }]
        });
        expect(getCellElements(table).map((element) => [
            element.getAttribute("data-ym-table-row-id"),
            element.getAttribute("data-ym-table-column-id")
        ])).toEqual([
            ["alpha", "name"],
            ["alpha", "done"],
            ["bravo", "name"],
            ["bravo", "done"]
        ]);
        let grid = table.getHtml().get().querySelector('[data-ym-role="table-grid"]');
        let columns = Array.from(table.getHtml().get().querySelectorAll('[data-ym-role="table-column"]'));
        expect(grid.style.getPropertyValue("--studio-table-min-width")).toBe("240px");
        expect(columns.map((element) => [
            element.getAttribute("data-ym-table-column-id"),
            element.style.width
        ])).toEqual([
            ["name", "120px"],
            ["done", "120px"]
        ]);
        expect(table.getChildComponents()).toEqual([]);
    });

    it("selects and updates cells through root api by stable row and column ids", () => {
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

        expect(table.selectCell("alpha", "done")).toBe(true);
        expect(table.getSelectedCell()).toEqual({
            rowId: "alpha",
            columnId: "done"
        });
        expect(table.updateCellById("alpha", "done", true)).toBe(true);
        expect(table.getCellDescriptor("alpha", "done")).toMatchObject({
            rowId: "alpha",
            columnId: "done",
            value: true,
            selected: true
        });
        expect(table.updateCellById("missing", "done", false)).toBe(false);
        expect(table.updateCellById("alpha", "missing", false)).toBe(false);
    });

    it("does not select disabled row or column cells", () => {
        let table = new Table({
            columns: [{
                id: "name",
                disabled: true
            }, "done"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    done: false
                }
            }, {
                id: "bravo",
                disabled: true,
                cells: {
                    name: "Bravo",
                    done: true
                }
            }]
        });

        expect(table.selectCell("alpha", "name")).toBe(false);
        expect(table.selectCell("bravo", "done")).toBe(false);
        expect(table.selectCell("alpha", "done")).toBe(true);
        expect(table.getSelectedCell()).toEqual({
            rowId: "alpha",
            columnId: "done"
        });
    });

    it("delegates UI cell clicks through the selection request API", () => {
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
        let requestSelectCell = vi.spyOn(table, "requestSelectCell").mockReturnValue(true);

        table.getUI().installDomListeners(table);
        getCellElements(table)[1].dispatchEvent(new MouseEvent("click", {
            bubbles: true
        }));
        table.getUI().uninstallDomListeners(table);

        expect(requestSelectCell).toHaveBeenCalledWith("alpha", "done");
    });

    it("supports lightweight cell renderers and update callbacks without making cells components", () => {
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
        let rendererContext = null;
        let requestUpdateCell = vi.spyOn(table, "requestUpdateCell");

        table.setCellRenderer((cell, context) => {
            if (cell.columnId !== "done") {
                return String(cell.value);
            }

            rendererContext = context;
            let label = context.document.createElement("label");
            label.setAttribute("data-rendered-cell", cell.rowId + ":" + cell.columnId);
            let checkbox = context.document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = cell.value === true;
            checkbox.addEventListener("change", () => {
                context.updateCell(checkbox.checked);
            });
            label.appendChild(checkbox);
            label.append(checkbox.checked ? "done" : "pending");
            return label;
        });

        expect(table.getHtml().get().querySelector("[data-rendered-cell='alpha:done']").textContent).toBe("pending");
        let checkbox = table.getHtml().get().querySelector("[data-rendered-cell='alpha:done'] input");
        checkbox.checked = true;
        checkbox.dispatchEvent(new Event("change", {
            bubbles: true
        }));

        expect(rendererContext.component).toBe(table);
        expect(rendererContext.cell.rowId).toBe("alpha");
        expect(rendererContext.cell.columnId).toBe("done");
        expect(rendererContext.rowIndex).toBe(0);
        expect(rendererContext.columnIndex).toBe(1);
        expect(rendererContext.getCellDescriptor()).toMatchObject({
            rowId: "alpha",
            columnId: "done",
            value: true
        });
        expect(requestUpdateCell).toHaveBeenCalledWith("alpha", "done", true);
        expect(table.getCellDescriptor("alpha", "done").value).toBe(true);
        expect(table.getHtml().get().querySelector("[data-rendered-cell='alpha:done'] input").checked).toBe(true);
        expect(table.getChildComponents()).toEqual([]);
    });

    it("supports default inline cell editing through root api and UI projection", () => {
        let table = new Table({
            columns: ["name", {
                id: "locked",
                disabled: true
            }],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha",
                    locked: "Locked"
                }
            }]
        });

        expect(table.canEditCell("alpha", "name")).toBe(true);
        expect(table.canEditCell("alpha", "locked")).toBe(false);
        expect(table.startCellEdit("alpha", "locked")).toBe(false);
        expect(table.startCellEdit("alpha", "name")).toBe(true);
        expect(table.getEditingCell()).toEqual({
            rowId: "alpha",
            columnId: "name"
        });
        expect(table.getCellDescriptor("alpha", "name").editing).toBe(true);

        let input = table.getHtml().get().querySelector('[data-ym-role="table-cell-editor-input"]');
        expect(input).toBeInstanceOf(HTMLInputElement);
        expect(input.value).toBe("Alpha");

        input.value = "Alpha edited";
        input.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Enter",
            bubbles: true,
            cancelable: true
        }));

        expect(table.getEditingCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "name")).toMatchObject({
            value: "Alpha edited",
            editing: false
        });

        expect(table.startCellEdit("alpha", "name")).toBe(true);
        input = table.getHtml().get().querySelector('[data-ym-role="table-cell-editor-input"]');
        input.value = "Discarded";
        input.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true
        }));

        expect(table.getEditingCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "name").value).toBe("Alpha edited");
        expect(table.getChildComponents()).toEqual([]);
    });

    it("starts inline editing from UI double click and commits on blur", () => {
        let table = new Table({
            columns: ["name"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha"
                }
            }]
        });

        table.getUI().installDomListeners(table);
        getCellElements(table)[0].dispatchEvent(new MouseEvent("dblclick", {
            bubbles: true,
            cancelable: true
        }));
        table.getUI().uninstallDomListeners(table);

        expect(table.getEditingCell()).toEqual({
            rowId: "alpha",
            columnId: "name"
        });
        let input = table.getHtml().get().querySelector('[data-ym-role="table-cell-editor-input"]');
        input.value = "Blur committed";
        input.dispatchEvent(new FocusEvent("blur", {
            bubbles: false
        }));

        expect(table.getEditingCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "name").value).toBe("Blur committed");
    });

    it("supports custom cell editors without making editor DOM canonical state", () => {
        let table = new Table({
            columns: ["name"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha"
                }
            }]
        });
        let editorContext = null;

        table.setCellEditor((cell, context) => {
            editorContext = context;
            let button = context.document.createElement("button");
            button.type = "button";
            button.setAttribute("data-editor-button", cell.rowId + ":" + cell.columnId);
            button.addEventListener("click", () => {
                context.commitCell(cell.value + " custom");
            });
            button.textContent = "commit";
            return button;
        });

        expect(table.startCellEdit("alpha", "name")).toBe(true);
        let button = table.getHtml().get().querySelector("[data-editor-button='alpha:name']");
        button.dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true
        }));

        expect(editorContext.component).toBe(table);
        expect(editorContext.cell.rowId).toBe("alpha");
        expect(editorContext.cell.columnId).toBe("name");
        expect(editorContext.getCellDescriptor()).toMatchObject({
            rowId: "alpha",
            columnId: "name",
            value: "Alpha custom"
        });
        expect(table.getEditingCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "name").value).toBe("Alpha custom");
    });

    it("requests semantic commands when a sender is available", () => {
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
        let sender = {
            sendMessage: vi.fn()
        };

        table.setRuntimeContract({
            pluginId: "Table",
            instanceId: "projectTable",
            room: "workspace.table"
        });
        table.setSender(sender);

        expect(table.requestSelectCell("alpha", "done")).toBe(true);
        expect(table.requestUpdateCell("alpha", "done", true)).toBe(true);
        expect(sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: TABLE_SELECT_CELL,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Table",
                        instanceId: "projectTable"
                    },
                    rowId: "alpha",
                    columnId: "done"
                },
                family: "command",
                room: "workspace.table",
                semantic: "semantic",
                transient: false
            }
        });
        expect(sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: TABLE_UPDATE_CELL,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Table",
                        instanceId: "projectTable"
                    },
                    rowId: "alpha",
                    columnId: "done",
                    value: true
                },
                family: "command",
                room: "workspace.table",
                semantic: "semantic",
                transient: false
            }
        });
        expect(table.getSelectedCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "done").value).toBe(false);
    });

    it("commits inline editing through semantic update command when a sender is available", () => {
        let table = new Table({
            columns: ["name"],
            rows: [{
                id: "alpha",
                cells: {
                    name: "Alpha"
                }
            }]
        });
        let sender = {
            sendMessage: vi.fn()
        };

        table.setRuntimeContract({
            pluginId: "Table",
            instanceId: "projectTable",
            room: "workspace.table"
        });
        table.setSender(sender);

        expect(table.startCellEdit("alpha", "name")).toBe(true);
        expect(table.commitCellEdit("Alpha command")).toBe(true);

        expect(table.getEditingCell()).toBe(null);
        expect(table.getCellDescriptor("alpha", "name").value).toBe("Alpha");
        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: TABLE_UPDATE_CELL,
                priority: 1,
                meta: {
                    target: {
                        pluginId: "Table",
                        instanceId: "projectTable"
                    },
                    rowId: "alpha",
                    columnId: "name",
                    value: "Alpha command"
                },
                family: "command",
                room: "workspace.table",
                semantic: "semantic",
                transient: false
            }
        });
    });

    it("roundtrips state through runtime config", () => {
        let table = new Table({
            state: {
                columns: [{
                    id: "name",
                    label: "Name"
                }, {
                    id: "done",
                    label: "Done"
                }],
                rows: [{
                    id: "alpha",
                    cells: {
                        name: "Alpha",
                        done: false
                    }
                }],
                selectedCell: {
                    rowId: "alpha",
                    columnId: "done"
                }
            }
        });

        let config = table.toConfig();
        expect(config).toEqual({
            component: "Table",
            role: null,
            state: {
                columns: [{
                    id: "name",
                    label: "Name"
                }, {
                    id: "done",
                    label: "Done"
                }],
                rows: [{
                    id: "alpha",
                    cells: {
                        name: "Alpha",
                        done: false
                    }
                }],
                selectedCell: {
                    rowId: "alpha",
                    columnId: "done"
                }
            }
        });

        let restored = new Table();
        restored.buildFromEnvironment(createComponentTestEnvironment(config));

        expect(restored.getSelectedCell()).toEqual({
            rowId: "alpha",
            columnId: "done"
        });
        expect(restored.getCellDescriptor("alpha", "done")).toMatchObject({
            value: false,
            selected: true
        });
    });

    it("rejects duplicate column and row ids instead of making ambiguous cell targets", () => {
        expect(() => new Table({
            columns: ["name", "name"]
        })).toThrow('Table column id "name" must be unique');
        expect(() => new Table({
            columns: ["name"],
            rows: ["alpha", "alpha"]
        })).toThrow('Table row id "alpha" must be unique');
    });
});
