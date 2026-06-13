import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/table-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const TABLE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        grid: '[data-ym-role="table-grid"]',
        colgroup: '[data-ym-role="table-colgroup"]',
        head: '[data-ym-role="table-head"]',
        body: '[data-ym-role="table-body"]'
    },
    defaultRole: "body",
    requiredRoles: ["table-root", "table-viewport", "table-grid", "table-head", "table-body"]
});

const TABLE_UI_LISTENERS = new WeakMap();
const DEFAULT_TABLE_COLUMN_WIDTH_PX = 120;

function resolveCellElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let cellElement = target.closest('[data-ym-role="table-cell"]');
    return cellElement instanceof Element && root.contains(cellElement)
        ? cellElement
        : null;
}

function resolveCellEditorElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let editorElement = target.closest('[data-ym-role="table-cell-editor"]');
    return editorElement instanceof Element && root.contains(editorElement)
        ? editorElement
        : null;
}

function resolveCellReference(cellElement) {
    if (!(cellElement instanceof Element)) {
        return null;
    }

    let rowId = cellElement.getAttribute("data-ym-table-row-id");
    let columnId = cellElement.getAttribute("data-ym-table-column-id");
    return typeof rowId === "string" && rowId.length > 0
        && typeof columnId === "string" && columnId.length > 0
        ? {
            rowId: rowId,
            columnId: columnId
        }
        : null;
}

function createElement(documentRef, tagName, className, role = null) {
    let element = documentRef.createElement(tagName);
    if (typeof className === "string" && className.length > 0) {
        element.className = className;
    }
    if (typeof role === "string" && role.length > 0) {
        element.setAttribute("data-ym-role", role);
    }
    return element;
}

function clearElement(element) {
    while (element.firstChild != null) {
        element.removeChild(element.firstChild);
    }
}

function formatCellValue(value) {
    return value == null ? "" : String(value);
}

function resolveColumnWidthPx(column) {
    return column != null && typeof column.widthPx === "number" && Number.isFinite(column.widthPx)
        ? column.widthPx
        : DEFAULT_TABLE_COLUMN_WIDTH_PX;
}

function resolveDirectChildByRole(element, role) {
    if (!(element instanceof Element) || typeof role !== "string" || role.length < 1) {
        return null;
    }

    let children = Array.from(element.children);
    for (let i = 0; i < children.length; i++) {
        if (children[i].getAttribute("data-ym-role") === role) {
            return children[i];
        }
    }
    return null;
}

function isColGroupElement(value) {
    return value instanceof Element && value.tagName.toLowerCase() === "colgroup";
}

var ui = null;
export default class TableUI extends ComponentUI {

    static createUi(component) {
        if (ui == null) {
            ui = new TableUI();
        }
        return ui;
    }

    getBuiltinRoleTemplate() {
        return TABLE_ROLE_TEMPLATE;
    }

    installDomListeners(component) {
        this.uninstallDomListeners(component);

        let root = this.resolveElement(component);
        if (!(root instanceof Element)) {
            return;
        }

        let clickHandler = (event) => {
            if (resolveCellEditorElement(event.target, root) instanceof Element) {
                return;
            }

            let cellElement = resolveCellElement(event.target, root);
            if (!(cellElement instanceof Element)) {
                return;
            }
            if (cellElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }

            let cellRef = resolveCellReference(cellElement);
            if (cellRef != null && typeof component.requestSelectCell === "function") {
                component.requestSelectCell(cellRef.rowId, cellRef.columnId);
            }
        };

        let doubleClickHandler = (event) => {
            if (resolveCellEditorElement(event.target, root) instanceof Element) {
                return;
            }

            let cellElement = resolveCellElement(event.target, root);
            if (!(cellElement instanceof Element) || cellElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }

            let cellRef = resolveCellReference(cellElement);
            if (cellRef == null) {
                return;
            }

            event.preventDefault();
            if (typeof component.requestSelectCell === "function") {
                component.requestSelectCell(cellRef.rowId, cellRef.columnId);
            }
            if (typeof component.startCellEdit === "function") {
                component.startCellEdit(cellRef.rowId, cellRef.columnId);
            }
        };

        let keyHandler = (event) => {
            if (resolveCellEditorElement(event.target, root) instanceof Element) {
                return;
            }

            let cellElement = resolveCellElement(event.target, root);
            if (!(cellElement instanceof Element) || cellElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }

            let cellRef = resolveCellReference(cellElement);
            if (cellRef == null) {
                return;
            }

            if (event.key === "Enter" || event.key === "F2") {
                event.preventDefault();
                if (typeof component.requestSelectCell === "function") {
                    component.requestSelectCell(cellRef.rowId, cellRef.columnId);
                }
                if (typeof component.startCellEdit === "function") {
                    component.startCellEdit(cellRef.rowId, cellRef.columnId);
                }
                return;
            }

            if (event.key === " " && typeof component.requestSelectCell === "function") {
                event.preventDefault();
                component.requestSelectCell(cellRef.rowId, cellRef.columnId);
            }
        };

        root.addEventListener("click", clickHandler);
        root.addEventListener("dblclick", doubleClickHandler);
        root.addEventListener("keydown", keyHandler);
        TABLE_UI_LISTENERS.set(component, {
            root: root,
            clickHandler: clickHandler,
            doubleClickHandler: doubleClickHandler,
            keyHandler: keyHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = TABLE_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.clickHandler);
        entry.root.removeEventListener("dblclick", entry.doubleClickHandler);
        entry.root.removeEventListener("keydown", entry.keyHandler);
        TABLE_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let grid = this.resolveRoleTarget(component, "grid");
        let head = this.resolveRoleTarget(component, "head");
        let body = this.resolveRoleTarget(component, "body");
        if (!(root instanceof Element) || !(grid instanceof HTMLTableElement)
            || !(head instanceof Element) || !(body instanceof Element)
            || typeof component.getColumnDescriptors !== "function"
            || typeof component.getRowDescriptors !== "function") {
            return;
        }

        let columns = component.getColumnDescriptors();
        root.setAttribute("role", "region");
        this.renderColumnModel(component, grid, columns);
        this.renderHead(component, head, columns);
        this.renderBody(component, body, columns, component.getRowDescriptors());
    }

    renderColumnModel(component, grid, columns) {
        let documentRef = grid.ownerDocument || document;
        let colgroup = this.resolveRoleTarget(component, "colgroup");
        if (!isColGroupElement(colgroup)) {
            colgroup = resolveDirectChildByRole(grid, "table-colgroup");
        }
        if (!isColGroupElement(colgroup)) {
            colgroup = documentRef.createElement("colgroup");
            colgroup.setAttribute("data-ym-role", "table-colgroup");
            grid.insertBefore(colgroup, grid.firstChild);
        }

        let totalWidthPx = 0;
        clearElement(colgroup);
        for (let i = 0; i < columns.length; i++) {
            let widthPx = resolveColumnWidthPx(columns[i]);
            totalWidthPx += widthPx;
            let column = createElement(documentRef, "col", "studio-table__column", "table-column");
            column.setAttribute("data-ym-table-column-id", columns[i].id);
            column.setAttribute("data-ym-table-column-index", String(i));
            column.style.width = widthPx + "px";
            colgroup.appendChild(column);
        }

        if (totalWidthPx > 0) {
            grid.style.setProperty("--studio-table-min-width", totalWidthPx + "px");
        } else {
            grid.style.removeProperty("--studio-table-min-width");
        }
    }

    renderHead(component, head, columns) {
        let documentRef = head.ownerDocument || document;
        let row = documentRef.createElement("tr");
        row.className = "studio-table__head-row";
        row.setAttribute("data-ym-role", "table-head-row");

        for (let i = 0; i < columns.length; i++) {
            let cell = createElement(documentRef, "th", "studio-table__header-cell", "table-header-cell");
            cell.setAttribute("data-ym-table-column-id", columns[i].id);
            cell.setAttribute("data-ym-table-column-index", String(i));
            cell.scope = "col";
            cell.style.width = resolveColumnWidthPx(columns[i]) + "px";
            if (columns[i].disabled === true) {
                cell.setAttribute("data-ym-state-disabled", "true");
            }
            cell.textContent = typeof columns[i].label === "string" ? columns[i].label : columns[i].id;
            row.appendChild(cell);
        }

        clearElement(head);
        head.appendChild(row);
    }

    renderBody(component, body, columns, rows) {
        let documentRef = body.ownerDocument || document;
        let fragment = documentRef.createDocumentFragment();

        for (let i = 0; i < rows.length; i++) {
            let rowElement = createElement(documentRef, "tr", "studio-table__row", "table-row");
            rowElement.setAttribute("data-ym-table-row-id", rows[i].id);
            rowElement.setAttribute("data-ym-table-row-index", String(i));
            if (rows[i].selected === true) {
                rowElement.setAttribute("data-ym-state-selected", "true");
            }
            if (rows[i].disabled === true) {
                rowElement.setAttribute("data-ym-state-disabled", "true");
            }

            for (let j = 0; j < columns.length; j++) {
                let descriptor = rows[i].cells[j];
                let cellElement = createElement(documentRef, "td", "studio-table__cell", "table-cell");
                this.renderCell(component, cellElement, descriptor, i, j);
                rowElement.appendChild(cellElement);
            }
            fragment.appendChild(rowElement);
        }

        clearElement(body);
        body.appendChild(fragment);
    }

    renderCell(component, cellElement, descriptor, rowIndex, columnIndex) {
        cellElement.setAttribute("data-ym-table-row-id", descriptor.rowId);
        cellElement.setAttribute("data-ym-table-column-id", descriptor.columnId);
        cellElement.setAttribute("data-ym-table-row-index", String(rowIndex));
        cellElement.setAttribute("data-ym-table-column-index", String(columnIndex));
        if (descriptor.selected === true) {
            cellElement.setAttribute("data-ym-state-selected", "true");
            cellElement.setAttribute("aria-selected", "true");
        } else {
            cellElement.removeAttribute("data-ym-state-selected");
            cellElement.setAttribute("aria-selected", "false");
        }
        if (descriptor.disabled === true) {
            cellElement.setAttribute("data-ym-state-disabled", "true");
            cellElement.setAttribute("aria-disabled", "true");
        } else {
            cellElement.removeAttribute("data-ym-state-disabled");
            cellElement.removeAttribute("aria-disabled");
        }
        if (descriptor.editing === true) {
            cellElement.setAttribute("data-ym-state-editing", "true");
        } else {
            cellElement.removeAttribute("data-ym-state-editing");
        }
        cellElement.tabIndex = descriptor.disabled === true ? -1 : 0;

        if (descriptor.editing === true && this.renderCellEditor(component, cellElement, descriptor, rowIndex, columnIndex)) {
            return;
        }

        if (this.renderCustomCell(component, cellElement, descriptor, rowIndex, columnIndex)) {
            return;
        }

        this.renderDefaultCell(cellElement, descriptor);
    }

    renderCustomCell(component, cellElement, descriptor, rowIndex, columnIndex) {
        let renderer = typeof component.getCellRenderer === "function"
            ? component.getCellRenderer()
            : null;
        if (renderer == null) {
            return false;
        }

        let context = {
            component: component,
            cell: descriptor,
            rowId: descriptor.rowId,
            columnId: descriptor.columnId,
            rowIndex: rowIndex,
            columnIndex: columnIndex,
            element: cellElement,
            document: cellElement.ownerDocument || document,
            getCellDescriptor() {
                return typeof component.getCellDescriptor === "function"
                    ? component.getCellDescriptor(descriptor.rowId, descriptor.columnId)
                    : null;
            },
            updateCell(value) {
                return typeof component.requestUpdateCell === "function"
                    ? component.requestUpdateCell(descriptor.rowId, descriptor.columnId, value)
                    : false;
            },
            selectCell() {
                return typeof component.requestSelectCell === "function"
                    ? component.requestSelectCell(descriptor.rowId, descriptor.columnId)
                    : false;
            }
        };
        let rendered = typeof renderer === "function"
            ? renderer(descriptor, context)
            : typeof renderer.renderCell === "function"
                ? renderer.renderCell(descriptor, context)
                : null;

        if (rendered instanceof Node) {
            clearElement(cellElement);
            cellElement.appendChild(rendered);
            return true;
        }
        if (typeof rendered === "string") {
            cellElement.textContent = rendered;
            return true;
        }
        return rendered === true;
    }

    renderCellEditor(component, cellElement, descriptor, rowIndex, columnIndex) {
        let renderer = typeof component.getCellEditor === "function"
            ? component.getCellEditor()
            : null;
        let context = this.createCellEditorContext(component, cellElement, descriptor, rowIndex, columnIndex);
        if (renderer != null) {
            let rendered = typeof renderer === "function"
                ? renderer(descriptor, context)
                : typeof renderer.renderEditor === "function"
                    ? renderer.renderEditor(descriptor, context)
                    : null;

            if (rendered instanceof Node) {
                clearElement(cellElement);
                cellElement.appendChild(rendered);
                return true;
            }
            if (typeof rendered === "string") {
                cellElement.textContent = rendered;
                return true;
            }
            if (rendered === true) {
                return true;
            }
        }

        this.renderDefaultCellEditor(cellElement, descriptor, context);
        return true;
    }

    createCellEditorContext(component, cellElement, descriptor, rowIndex, columnIndex) {
        return {
            component: component,
            cell: descriptor,
            value: descriptor.value,
            rowId: descriptor.rowId,
            columnId: descriptor.columnId,
            rowIndex: rowIndex,
            columnIndex: columnIndex,
            element: cellElement,
            document: cellElement.ownerDocument || document,
            getCellDescriptor() {
                return typeof component.getCellDescriptor === "function"
                    ? component.getCellDescriptor(descriptor.rowId, descriptor.columnId)
                    : null;
            },
            commitCell(value) {
                return typeof component.commitCellEdit === "function"
                    ? component.commitCellEdit(value)
                    : false;
            },
            cancelEdit() {
                return typeof component.cancelCellEdit === "function"
                    ? component.cancelCellEdit()
                    : false;
            },
            updateCell(value) {
                return typeof component.requestUpdateCell === "function"
                    ? component.requestUpdateCell(descriptor.rowId, descriptor.columnId, value)
                    : false;
            },
            selectCell() {
                return typeof component.requestSelectCell === "function"
                    ? component.requestSelectCell(descriptor.rowId, descriptor.columnId)
                    : false;
            }
        };
    }

    renderDefaultCellEditor(cellElement, descriptor, context) {
        let documentRef = cellElement.ownerDocument || document;
        let wrapper = createElement(documentRef, "div", "studio-table__cell-editor", "table-cell-editor");
        let input = createElement(documentRef, "input", "studio-table__cell-editor-input", "table-cell-editor-input");
        input.type = "text";
        input.value = formatCellValue(descriptor.value);
        input.setAttribute("data-dnd-no-drag", "");
        input.addEventListener("click", (event) => {
            event.stopPropagation();
        });
        input.addEventListener("dblclick", (event) => {
            event.stopPropagation();
        });
        input.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                context.commitCell(input.value);
            } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                context.cancelEdit();
            }
        });
        input.addEventListener("blur", () => {
            context.commitCell(input.value);
        });
        wrapper.appendChild(input);

        clearElement(cellElement);
        cellElement.appendChild(wrapper);

        setTimeout(() => {
            if (input.isConnected) {
                input.focus();
                input.select();
            }
        }, 0);
    }

    renderDefaultCell(cellElement, descriptor) {
        let documentRef = cellElement.ownerDocument || document;
        let content = createElement(documentRef, "div", "studio-table__cell-content");
        content.textContent = formatCellValue(descriptor.value);
        clearElement(cellElement);
        cellElement.appendChild(content);
    }
}
