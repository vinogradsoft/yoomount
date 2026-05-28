import ComponentUI from "./ComponentUI";
import container from "../../themes/studio/html/table-container.html";
import {createRoleTemplate} from "./RoleTemplate";

const TABLE_ROLE_TEMPLATE = createRoleTemplate({
    html: container,
    roles: {
        head: '[data-ym-role="table-head"]',
        body: '[data-ym-role="table-body"]'
    },
    defaultRole: "body",
    requiredRoles: ["table-root", "table-viewport", "table-grid", "table-head", "table-body"]
});

const TABLE_UI_LISTENERS = new WeakMap();

function resolveCellElement(target, root) {
    if (!(target instanceof Element) || !(root instanceof Element)) {
        return null;
    }

    let cellElement = target.closest('[data-ym-role="table-cell"]');
    return cellElement instanceof Element && root.contains(cellElement)
        ? cellElement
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
            let cellElement = resolveCellElement(event.target, root);
            if (!(cellElement instanceof Element)) {
                return;
            }
            if (cellElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }

            let rowId = cellElement.getAttribute("data-ym-table-row-id");
            let columnId = cellElement.getAttribute("data-ym-table-column-id");
            if (typeof rowId === "string" && rowId.length > 0
                && typeof columnId === "string" && columnId.length > 0
                && typeof component.requestSelectCell === "function") {
                component.requestSelectCell(rowId, columnId);
            }
        };

        let keyHandler = (event) => {
            if (event.key !== "Enter" && event.key !== " ") {
                return;
            }

            let cellElement = resolveCellElement(event.target, root);
            if (!(cellElement instanceof Element) || cellElement.getAttribute("data-ym-state-disabled") === "true") {
                return;
            }

            let rowId = cellElement.getAttribute("data-ym-table-row-id");
            let columnId = cellElement.getAttribute("data-ym-table-column-id");
            if (typeof rowId === "string" && rowId.length > 0
                && typeof columnId === "string" && columnId.length > 0
                && typeof component.requestSelectCell === "function") {
                event.preventDefault();
                component.requestSelectCell(rowId, columnId);
            }
        };

        root.addEventListener("click", clickHandler);
        root.addEventListener("keydown", keyHandler);
        TABLE_UI_LISTENERS.set(component, {
            root: root,
            clickHandler: clickHandler,
            keyHandler: keyHandler
        });
    }

    uninstallDomListeners(component) {
        let entry = TABLE_UI_LISTENERS.get(component);
        if (entry == null) {
            return;
        }

        entry.root.removeEventListener("click", entry.clickHandler);
        entry.root.removeEventListener("keydown", entry.keyHandler);
        TABLE_UI_LISTENERS.delete(component);
    }

    transform(component) {
        let root = this.resolveElement(component);
        let head = this.resolveRoleTarget(component, "head");
        let body = this.resolveRoleTarget(component, "body");
        if (!(root instanceof Element) || !(head instanceof Element) || !(body instanceof Element)
            || typeof component.getColumnDescriptors !== "function"
            || typeof component.getRowDescriptors !== "function") {
            return;
        }

        root.setAttribute("role", "region");
        this.renderHead(component, head, component.getColumnDescriptors());
        this.renderBody(component, body, component.getColumnDescriptors(), component.getRowDescriptors());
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
            if (typeof columns[i].widthPx === "number") {
                cell.style.width = columns[i].widthPx + "px";
            }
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
        cellElement.tabIndex = descriptor.disabled === true ? -1 : 0;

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

    renderDefaultCell(cellElement, descriptor) {
        let documentRef = cellElement.ownerDocument || document;
        let content = createElement(documentRef, "div", "studio-table__cell-content");
        content.textContent = formatCellValue(descriptor.value);
        clearElement(cellElement);
        cellElement.appendChild(content);
    }
}
