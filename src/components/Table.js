import Container from "./Container";
import PropertyEvent from "./event/PropertyEvent";
import TableUI from "./ui/TableUI";
import TableModel, {
    normalizeTableCellReference,
    normalizeTableColumnId,
    normalizeTableRowId
} from "./TableModel";
import {
    createTableIntentJobMessage,
    TABLE_SELECT_CELL,
    TABLE_UPDATE_CELL
} from "./TableIntentNames";

function resolveStateConfig(input = null) {
    if (input != null && typeof input === "object" && input.state != null && typeof input.state === "object") {
        return input.state;
    }
    return input != null && typeof input === "object" ? input : null;
}

function normalizeRenderer(renderer = null) {
    return typeof renderer === "function"
        || (renderer != null && typeof renderer === "object" && typeof renderer.renderCell === "function")
        ? renderer
        : null;
}

function normalizeEditor(editor = null) {
    return typeof editor === "function"
        || (editor != null && typeof editor === "object" && typeof editor.renderEditor === "function")
        ? editor
        : null;
}

export default class Table extends Container {

    constructor(data = {}) {
        super();
        this.name = "Table";
        this.model = null;
        this.cellRenderer = null;
        this.cellEditor = null;
        this.editingCell = null;
        this.setUI(TableUI.createUi(this));
        this.modelHandler = new ModelHandler(this);
        this.addPropertyChangeListener(this.modelHandler);
        this.setModel(new TableModel());
        this.applyStateConfig(resolveStateConfig(data));
    }

    getModel() {
        return this.model;
    }

    setModel(model) {
        if (model == null || typeof model.addStateChangedListener !== "function") {
            return false;
        }

        let oldValue = this.model;
        if (oldValue === model) {
            return false;
        }

        this.model = model;
        let event = new PropertyEvent(this, "MODEL_CHANGED", oldValue, model);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    setCellRenderer(renderer = null) {
        let normalized = normalizeRenderer(renderer);
        if (this.cellRenderer === normalized) {
            return false;
        }

        let oldValue = this.cellRenderer;
        this.cellRenderer = normalized;
        let event = new PropertyEvent(this, "TABLE_CELL_RENDERER_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getCellRenderer() {
        return this.cellRenderer;
    }

    setCellEditor(editor = null) {
        let normalized = normalizeEditor(editor);
        if (this.cellEditor === normalized) {
            return false;
        }

        let oldValue = this.cellEditor;
        this.cellEditor = normalized;
        let event = new PropertyEvent(this, "TABLE_CELL_EDITOR_CHANGED", oldValue, normalized);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    getCellEditor() {
        return this.cellEditor;
    }

    setColumns(columns = []) {
        let model = this.getModel();
        return model != null && typeof model.setColumns === "function"
            ? model.setColumns(columns)
            : false;
    }

    setRows(rows = []) {
        let model = this.getModel();
        return model != null && typeof model.setRows === "function"
            ? model.setRows(rows)
            : false;
    }

    getColumns() {
        let model = this.getModel();
        return model != null && typeof model.getColumns === "function"
            ? model.getColumns()
            : [];
    }

    getRows() {
        let model = this.getModel();
        return model != null && typeof model.getRows === "function"
            ? model.getRows()
            : [];
    }

    hasColumn(columnId) {
        return this.getColumnDescriptorById(columnId) != null;
    }

    hasRow(rowId) {
        return this.getRowDescriptorById(rowId) != null;
    }

    hasCell(rowId, columnId) {
        let model = this.getModel();
        return model != null
            && typeof model.hasCell === "function"
            && model.hasCell(rowId, columnId);
    }

    getColumnDescriptors() {
        let model = this.getModel();
        return model != null && typeof model.getColumnDescriptors === "function"
            ? model.getColumnDescriptors()
            : [];
    }

    getRowDescriptors() {
        let model = this.getModel();
        let rows = model != null && typeof model.getRowDescriptors === "function"
            ? model.getRowDescriptors()
            : [];
        return rows.map((row) => {
            let cells = Array.isArray(row.cells)
                ? row.cells.map((cell) => this.enrichCellDescriptor(cell))
                : [];
            return Object.assign({}, row, {
                selected: cells.some((cell) => cell != null && cell.selected === true),
                cells: cells
            });
        });
    }

    getColumnDescriptorById(columnId) {
        let normalizedColumnId = normalizeTableColumnId(columnId);
        if (normalizedColumnId == null) {
            return null;
        }

        let descriptors = this.getColumnDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i].id === normalizedColumnId) {
                return descriptors[i];
            }
        }
        return null;
    }

    getRowDescriptorById(rowId) {
        let normalizedRowId = normalizeTableRowId(rowId);
        if (normalizedRowId == null) {
            return null;
        }

        let descriptors = this.getRowDescriptors();
        for (let i = 0; i < descriptors.length; i++) {
            if (descriptors[i].id === normalizedRowId) {
                return descriptors[i];
            }
        }
        return null;
    }

    getCellDescriptor(rowId, columnId) {
        let model = this.getModel();
        let descriptor = model != null && typeof model.getCellDescriptor === "function"
            ? model.getCellDescriptor(rowId, columnId)
            : null;
        return this.enrichCellDescriptor(descriptor);
    }

    enrichCellDescriptor(descriptor = null) {
        if (descriptor == null || typeof descriptor !== "object") {
            return null;
        }

        return Object.assign({}, descriptor, {
            editing: this.isCellEditing(descriptor.rowId, descriptor.columnId)
        });
    }

    updateCellById(rowId, columnId, value) {
        let model = this.getModel();
        return model != null && typeof model.updateCellById === "function"
            ? model.updateCellById(rowId, columnId, value)
            : false;
    }

    canUpdateCellById(rowId, columnId) {
        if (normalizeTableRowId(rowId) == null || normalizeTableColumnId(columnId) == null) {
            return false;
        }

        let model = this.getModel();
        return model != null
            && typeof model.hasCell === "function"
            && model.hasCell(rowId, columnId);
    }

    selectCell(rowId, columnId) {
        let model = this.getModel();
        return model != null && typeof model.selectCell === "function"
            ? model.selectCell(rowId, columnId)
            : false;
    }

    canSelectCell(rowId, columnId) {
        let descriptor = this.getCellDescriptor(rowId, columnId);
        return descriptor != null && descriptor.disabled !== true;
    }

    canEditCell(rowId, columnId) {
        return this.canSelectCell(rowId, columnId) && this.canUpdateCellById(rowId, columnId);
    }

    startCellEdit(rowId, columnId) {
        let cellRef = normalizeTableCellReference(rowId, columnId);
        if (cellRef == null || !this.canEditCell(cellRef.rowId, cellRef.columnId)) {
            return false;
        }
        if (this.isCellEditing(cellRef.rowId, cellRef.columnId)) {
            return false;
        }

        let oldValue = this.getEditingCell();
        this.editingCell = cellRef;
        let event = new PropertyEvent(this, "TABLE_CELL_EDITING_CHANGED", oldValue, this.getEditingCell());
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    cancelCellEdit() {
        if (this.editingCell == null) {
            return false;
        }

        let oldValue = this.getEditingCell();
        this.editingCell = null;
        let event = new PropertyEvent(this, "TABLE_CELL_EDITING_CHANGED", oldValue, null);
        this.contextSupport.getSupport(this).executeEvent(event);
        return true;
    }

    commitCellEdit(value) {
        let editingCell = this.getEditingCell();
        if (editingCell == null) {
            return false;
        }

        let accepted = this.requestUpdateCell(editingCell.rowId, editingCell.columnId, value);
        if (accepted !== true) {
            return false;
        }

        this.cancelCellEdit();
        return true;
    }

    getEditingCell() {
        return this.editingCell == null
            ? null
            : {
                rowId: this.editingCell.rowId,
                columnId: this.editingCell.columnId
            };
    }

    isCellEditing(rowId, columnId) {
        let cellRef = normalizeTableCellReference(rowId, columnId);
        return cellRef != null
            && this.editingCell != null
            && this.editingCell.rowId === cellRef.rowId
            && this.editingCell.columnId === cellRef.columnId;
    }

    clearSelection() {
        let model = this.getModel();
        return model != null && typeof model.clearSelection === "function"
            ? model.clearSelection()
            : false;
    }

    getSelectedCell() {
        let model = this.getModel();
        return model != null && typeof model.getSelectedCell === "function"
            ? model.getSelectedCell()
            : null;
    }

    isCellSelected(rowId, columnId) {
        let cellRef = normalizeTableCellReference(rowId, columnId);
        let selectedCell = this.getSelectedCell();
        return cellRef != null
            && selectedCell != null
            && selectedCell.rowId === cellRef.rowId
            && selectedCell.columnId === cellRef.columnId;
    }

    getSelectedCellDescriptor() {
        let selectedCell = this.getSelectedCell();
        return selectedCell == null
            ? null
            : this.getCellDescriptor(selectedCell.rowId, selectedCell.columnId);
    }

    requestSelectCell(rowId, columnId) {
        if (!this.canSelectCell(rowId, columnId)) {
            return false;
        }

        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.isCellSelected(rowId, columnId) || this.selectCell(rowId, columnId);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.isCellSelected(rowId, columnId) || this.selectCell(rowId, columnId);
        }

        sender.sendMessage(createTableIntentJobMessage(TABLE_SELECT_CELL, {
            target: target,
            rowId: rowId,
            columnId: columnId
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    requestUpdateCell(rowId, columnId, value) {
        if (!this.canUpdateCellById(rowId, columnId)) {
            return false;
        }

        let sender = typeof this.getSender === "function"
            ? this.getSender()
            : null;
        if (sender == null || typeof sender.sendMessage !== "function") {
            return this.updateCellById(rowId, columnId, value);
        }

        let target = this.createRuntimeTarget();
        if (target == null) {
            return this.updateCellById(rowId, columnId, value);
        }

        sender.sendMessage(createTableIntentJobMessage(TABLE_UPDATE_CELL, {
            target: target,
            rowId: rowId,
            columnId: columnId,
            value: value
        }, {
            room: this.getRuntimeRoom()
        }));
        return true;
    }

    applyStateConfig(state = null) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        if (Array.isArray(state.columns)) {
            this.setColumns(state.columns);
        }
        if (Array.isArray(state.rows)) {
            this.setRows(state.rows);
        }

        let selectedCell = state.selectedCell != null && typeof state.selectedCell === "object"
            ? normalizeTableCellReference(state.selectedCell.rowId, state.selectedCell.columnId)
            : null;
        if (selectedCell != null) {
            this.selectCell(selectedCell.rowId, selectedCell.columnId);
        } else if (Object.prototype.hasOwnProperty.call(state, "selectedCell")) {
            this.clearSelection();
        }
        return true;
    }

    getStateEnvironment() {
        let state = {};
        let columns = this.getColumns();
        if (columns.length > 0) {
            state.columns = columns;
        }

        let rows = this.getRows();
        if (rows.length > 0) {
            state.rows = rows;
        }

        let selectedCell = this.getSelectedCell();
        if (selectedCell != null) {
            state.selectedCell = selectedCell;
        }

        return Object.keys(state).length > 0 ? state : null;
    }

    transform(initiator) {
        if (this.editingCell != null && !this.canEditCell(this.editingCell.rowId, this.editingCell.columnId)) {
            this.editingCell = null;
        }

        if (this.ui != null && typeof this.ui.transform === "function") {
            this.ui.transform(this);
        }
    }

    buildFromEnvironment(environment) {
        super.buildFromEnvironment(environment);
        let object = environment != null && typeof environment.getDefinition === "function"
            ? environment.getDefinition()
            : null;
        this.applyStateConfig(resolveStateConfig(object));
    }

    toConfig() {
        let env = super.toConfig();
        let state = this.getStateEnvironment();
        if (state != null) {
            env.state = state;
        }
        return env;
    }
}

class ModelHandler {

    constructor(component) {
        this.component = component;
    }

    firePropertyChange(propertyEvent) {
        let name = propertyEvent.getPropertyName();
        if (name === "MODEL_CHANGED") {
            let oldModel = propertyEvent.getOldValue();
            if (oldModel != null && typeof oldModel.removeStateChangedListener === "function") {
                oldModel.removeStateChangedListener(this);
            }
            let newModel = propertyEvent.getNewValue();
            if (newModel != null && typeof newModel.addStateChangedListener === "function") {
                newModel.addStateChangedListener(this);
            }
        }

        this.component.transform(this.component);
    }

    stateChanged(e) {
        this.component.transform(this.component);
    }
}
