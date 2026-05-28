import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

export function normalizeTableColumnId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeTableRowId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeTableColumnWidthPx(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0
        ? value
        : null;
}

export function normalizeTableCellReference(rowId = null, columnId = null) {
    let normalizedRowId = normalizeTableRowId(rowId);
    let normalizedColumnId = normalizeTableColumnId(columnId);
    return normalizedRowId != null && normalizedColumnId != null
        ? {
            rowId: normalizedRowId,
            columnId: normalizedColumnId
        }
        : null;
}

function sameTableCellReference(a = null, b = null) {
    return a != null && b != null && a.rowId === b.rowId && a.columnId === b.columnId;
}

function normalizeCellMap(cells = null) {
    if (!isPlainObject(cells)) {
        return {};
    }

    let result = {};
    for (let key of Object.getOwnPropertyNames(cells)) {
        let columnId = normalizeTableColumnId(key);
        if (columnId != null) {
            result[columnId] = cloneConfigValue(cells[key]);
        }
    }
    return result;
}

export function normalizeTableColumn(input = null, index = 0) {
    let source = typeof input === "string"
        ? {
            id: input,
            label: input
        }
        : input;

    if (!isPlainObject(source)) {
        return null;
    }

    let id = normalizeTableColumnId(source.id) || "column-" + index;
    let label = normalizeTableColumnId(source.label)
        || normalizeTableColumnId(source.title)
        || id;
    let column = {
        id: id,
        label: label
    };

    let widthPx = normalizeTableColumnWidthPx(source.widthPx);
    if (widthPx != null) {
        column.widthPx = widthPx;
    }
    if (source.disabled === true) {
        column.disabled = true;
    }
    if (hasOwn(source, "data")) {
        column.data = cloneConfigValue(source.data);
    }

    return column;
}

export function normalizeTableColumns(columns = []) {
    if (!Array.isArray(columns)) {
        return [];
    }

    let ids = new Set();
    let result = [];
    for (let i = 0; i < columns.length; i++) {
        let column = normalizeTableColumn(columns[i], i);
        if (column == null) {
            continue;
        }
        if (ids.has(column.id)) {
            throw new Error('Table column id "' + column.id + '" must be unique');
        }
        ids.add(column.id);
        result.push(column);
    }
    return result;
}

export function normalizeTableRow(input = null, index = 0) {
    let source = typeof input === "string"
        ? {
            id: input
        }
        : input;

    if (!isPlainObject(source)) {
        return null;
    }

    let id = normalizeTableRowId(source.id) || "row-" + index;
    let row = {
        id: id,
        cells: normalizeCellMap(source.cells)
    };

    let label = normalizeTableRowId(source.label)
        || normalizeTableRowId(source.title);
    if (label != null) {
        row.label = label;
    }
    if (source.disabled === true) {
        row.disabled = true;
    }
    if (hasOwn(source, "data")) {
        row.data = cloneConfigValue(source.data);
    }

    return row;
}

export function normalizeTableRows(rows = []) {
    if (!Array.isArray(rows)) {
        return [];
    }

    let ids = new Set();
    let result = [];
    for (let i = 0; i < rows.length; i++) {
        let row = normalizeTableRow(rows[i], i);
        if (row == null) {
            continue;
        }
        if (ids.has(row.id)) {
            throw new Error('Table row id "' + row.id + '" must be unique');
        }
        ids.add(row.id);
        result.push(row);
    }
    return result;
}

export function createTableColumnStateConfig(column = null) {
    if (!isPlainObject(column)) {
        return null;
    }

    let id = normalizeTableColumnId(column.id);
    if (id == null) {
        return null;
    }

    let result = {
        id: id
    };
    let label = normalizeTableColumnId(column.label);
    if (label != null) {
        result.label = label;
    }
    let widthPx = normalizeTableColumnWidthPx(column.widthPx);
    if (widthPx != null) {
        result.widthPx = widthPx;
    }
    if (column.disabled === true) {
        result.disabled = true;
    }
    if (hasOwn(column, "data")) {
        result.data = cloneConfigValue(column.data);
    }
    return result;
}

export function createTableRowStateConfig(row = null) {
    if (!isPlainObject(row)) {
        return null;
    }

    let id = normalizeTableRowId(row.id);
    if (id == null) {
        return null;
    }

    let result = {
        id: id,
        cells: normalizeCellMap(row.cells)
    };
    let label = normalizeTableRowId(row.label);
    if (label != null) {
        result.label = label;
    }
    if (row.disabled === true) {
        result.disabled = true;
    }
    if (hasOwn(row, "data")) {
        result.data = cloneConfigValue(row.data);
    }
    return result;
}

export function createTableColumnDescriptor(column = null, columnIndex = -1) {
    let state = createTableColumnStateConfig(column);
    if (state == null) {
        return null;
    }

    return Object.assign(state, {
        columnIndex: columnIndex,
        disabled: column != null && column.disabled === true
    });
}

export function createTableCellDescriptor(row = null, column = null, selectedCell = null, rowIndex = -1, columnIndex = -1) {
    let rowState = createTableRowStateConfig(row);
    let columnState = createTableColumnStateConfig(column);
    if (rowState == null || columnState == null) {
        return null;
    }

    let cells = isPlainObject(row.cells) ? row.cells : {};
    let hasValue = hasOwn(cells, columnState.id);
    let cellRef = {
        rowId: rowState.id,
        columnId: columnState.id
    };

    let descriptor = {
        rowId: rowState.id,
        columnId: columnState.id,
        rowIndex: rowIndex,
        columnIndex: columnIndex,
        value: hasValue ? cloneConfigValue(cells[columnState.id]) : null,
        hasValue: hasValue,
        selected: sameTableCellReference(cellRef, selectedCell),
        disabled: rowState.disabled === true || columnState.disabled === true
    };
    if (hasOwn(rowState, "data")) {
        descriptor.rowData = cloneConfigValue(rowState.data);
    }
    if (hasOwn(columnState, "data")) {
        descriptor.columnData = cloneConfigValue(columnState.data);
    }
    return descriptor;
}

export function createTableRowDescriptor(row = null, columns = [], selectedCell = null, rowIndex = -1) {
    let state = createTableRowStateConfig(row);
    if (state == null) {
        return null;
    }

    let cells = [];
    for (let i = 0; i < columns.length; i++) {
        let cell = createTableCellDescriptor(row, columns[i], selectedCell, rowIndex, i);
        if (cell != null) {
            cells.push(cell);
        }
    }

    return Object.assign(state, {
        rowIndex: rowIndex,
        selected: selectedCell != null && selectedCell.rowId === state.id,
        disabled: row != null && row.disabled === true,
        cells: cells
    });
}

export default class TableModel {

    constructor({columns = [], rows = []} = {}) {
        this.stateChangeListeners = new Map();
        this.columns = [];
        this.rows = [];
        this.selectedCell = null;
        this.setColumns(columns, {silent: true});
        this.setRows(rows, {silent: true});
    }

    addStateChangedListener(listener) {
        if (listener == null) {
            return false;
        }
        this.stateChangeListeners.set(listener, listener);
        return true;
    }

    removeStateChangedListener(listener) {
        return this.stateChangeListeners.delete(listener);
    }

    fireStateChanged(data, type) {
        let event = new ModelEvent(this, data, type);
        for (let [key, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    getColumns() {
        return this.columns.map((column) => createTableColumnStateConfig(column)).filter((column) => column != null);
    }

    getRows() {
        return this.rows.map((row) => createTableRowStateConfig(row)).filter((row) => row != null);
    }

    getColumnById(columnId) {
        let index = this.getColumnIndexById(columnId);
        return index === -1 ? null : this.columns[index];
    }

    getRowById(rowId) {
        let index = this.getRowIndexById(rowId);
        return index === -1 ? null : this.rows[index];
    }

    getColumnIndexById(columnId) {
        if (normalizeTableColumnId(columnId) == null) {
            return -1;
        }
        return this.columns.findIndex((column) => column.id === columnId);
    }

    getRowIndexById(rowId) {
        if (normalizeTableRowId(rowId) == null) {
            return -1;
        }
        return this.rows.findIndex((row) => row.id === rowId);
    }

    hasCell(rowId, columnId) {
        return this.getRowIndexById(rowId) !== -1 && this.getColumnIndexById(columnId) !== -1;
    }

    setColumns(columns = [], {silent = false} = {}) {
        let normalized = normalizeTableColumns(columns);
        let oldColumns = this.columns;
        let oldSelectedCell = this.selectedCell;

        this.columns = normalized;
        if (this.selectedCell != null && this.getColumnIndexById(this.selectedCell.columnId) === -1) {
            this.selectedCell = null;
        }

        if (silent !== true) {
            this.fireStateChanged({
                oldColumns: oldColumns,
                columns: this.columns,
                oldSelectedCell: oldSelectedCell,
                selectedCell: this.getSelectedCell()
            }, "SET_COLUMNS");
        }
        return true;
    }

    setRows(rows = [], {silent = false} = {}) {
        let normalized = normalizeTableRows(rows);
        let oldRows = this.rows;
        let oldSelectedCell = this.selectedCell;

        this.rows = normalized;
        if (this.selectedCell != null && this.getRowIndexById(this.selectedCell.rowId) === -1) {
            this.selectedCell = null;
        }

        if (silent !== true) {
            this.fireStateChanged({
                oldRows: oldRows,
                rows: this.rows,
                oldSelectedCell: oldSelectedCell,
                selectedCell: this.getSelectedCell()
            }, "SET_ROWS");
        }
        return true;
    }

    getColumnDescriptors() {
        return this.columns
            .map((column, index) => createTableColumnDescriptor(column, index))
            .filter((column) => column != null);
    }

    getRowDescriptors() {
        return this.rows
            .map((row, index) => createTableRowDescriptor(row, this.columns, this.selectedCell, index))
            .filter((row) => row != null);
    }

    getCellDescriptor(rowId, columnId) {
        let rowIndex = this.getRowIndexById(rowId);
        let columnIndex = this.getColumnIndexById(columnId);
        if (rowIndex === -1 || columnIndex === -1) {
            return null;
        }
        return createTableCellDescriptor(
            this.rows[rowIndex],
            this.columns[columnIndex],
            this.selectedCell,
            rowIndex,
            columnIndex
        );
    }

    updateCellById(rowId, columnId, value) {
        let rowIndex = this.getRowIndexById(rowId);
        let columnIndex = this.getColumnIndexById(columnId);
        if (rowIndex === -1 || columnIndex === -1) {
            return false;
        }

        let row = this.rows[rowIndex];
        let oldValue = hasOwn(row.cells, columnId)
            ? cloneConfigValue(row.cells[columnId])
            : null;
        row.cells[columnId] = cloneConfigValue(value);
        this.fireStateChanged({
            rowId: rowId,
            columnId: columnId,
            rowIndex: rowIndex,
            columnIndex: columnIndex,
            oldValue: oldValue,
            value: cloneConfigValue(value)
        }, "UPDATE_CELL");
        return true;
    }

    selectCell(rowId, columnId) {
        let row = this.getRowById(rowId);
        let column = this.getColumnById(columnId);
        if (row == null || column == null || row.disabled === true || column.disabled === true) {
            return false;
        }

        let selectedCell = normalizeTableCellReference(rowId, columnId);
        if (sameTableCellReference(this.selectedCell, selectedCell)) {
            return false;
        }

        let oldSelectedCell = this.getSelectedCell();
        this.selectedCell = selectedCell;
        this.fireStateChanged({
            oldSelectedCell: oldSelectedCell,
            selectedCell: this.getSelectedCell()
        }, "SELECT_CELL");
        return true;
    }

    clearSelection() {
        if (this.selectedCell == null) {
            return false;
        }

        let oldSelectedCell = this.getSelectedCell();
        this.selectedCell = null;
        this.fireStateChanged({
            oldSelectedCell: oldSelectedCell,
            selectedCell: null
        }, "CLEAR_SELECTION");
        return true;
    }

    getSelectedCell() {
        return this.selectedCell == null
            ? null
            : {
                rowId: this.selectedCell.rowId,
                columnId: this.selectedCell.columnId
            };
    }
}
