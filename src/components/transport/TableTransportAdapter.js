import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    resolveTableIntentDescriptor,
    TABLE_SELECT_CELL,
    TABLE_UPDATE_CELL
} from "../TableIntentNames";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

export default class TableTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [TABLE_SELECT_CELL]: resolveTableIntentDescriptor(TABLE_SELECT_CELL),
                [TABLE_UPDATE_CELL]: resolveTableIntentDescriptor(TABLE_UPDATE_CELL)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [TABLE_SELECT_CELL]: this.acceptSelectCell.bind(this),
                [TABLE_UPDATE_CELL]: this.acceptUpdateCell.bind(this)
            }
        };
    }

    acceptSelectCell(event) {
        let payload = this.resolveIntentMeta(event);
        let rowId = payload != null && typeof payload.rowId === "string"
            ? payload.rowId
            : null;
        let columnId = payload != null && typeof payload.columnId === "string"
            ? payload.columnId
            : null;
        if (rowId == null || columnId == null) {
            return false;
        }

        let component = this.getComponent();
        if (component == null || typeof component.selectCell !== "function") {
            return false;
        }
        if (typeof component.isCellSelected === "function" && component.isCellSelected(rowId, columnId)) {
            return true;
        }
        return component.selectCell(rowId, columnId);
    }

    acceptUpdateCell(event) {
        let payload = this.resolveIntentMeta(event);
        let rowId = payload != null && typeof payload.rowId === "string"
            ? payload.rowId
            : null;
        let columnId = payload != null && typeof payload.columnId === "string"
            ? payload.columnId
            : null;
        if (rowId == null || columnId == null || !hasOwn(payload, "value")) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.updateCellById === "function"
            ? component.updateCellById(rowId, columnId, payload.value)
            : false;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
