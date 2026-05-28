import ComponentTransportAdapter from "./ComponentTransportAdapter";
import {
    LIST_MOVE_ITEM,
    LIST_SELECT_ITEM,
    LIST_UPDATE_ITEM,
    resolveListIntentDescriptor
} from "../ListIntentNames";

function isPlainObject(value) {
    return value != null && typeof value === "object" && !Array.isArray(value);
}

export default class ListTransportAdapter extends ComponentTransportAdapter {

    getTransportMessageDescriptors() {
        return this.resolveRuntimeTransportMessageDescriptors({
            accept: {
                [LIST_MOVE_ITEM]: resolveListIntentDescriptor(LIST_MOVE_ITEM),
                [LIST_SELECT_ITEM]: resolveListIntentDescriptor(LIST_SELECT_ITEM),
                [LIST_UPDATE_ITEM]: resolveListIntentDescriptor(LIST_UPDATE_ITEM)
            },
            publish: {},
            subscribe: {}
        });
    }

    getTransportHandlers() {
        return {
            accept: {
                [LIST_MOVE_ITEM]: this.acceptMoveItem.bind(this),
                [LIST_SELECT_ITEM]: this.acceptSelectItem.bind(this),
                [LIST_UPDATE_ITEM]: this.acceptUpdateItem.bind(this)
            }
        };
    }

    acceptMoveItem(event) {
        let payload = this.resolveIntentMeta(event);
        let sourceItemId = payload != null && typeof payload.sourceItemId === "string"
            ? payload.sourceItemId
            : null;
        let targetItemId = payload != null && typeof payload.targetItemId === "string"
            ? payload.targetItemId
            : null;
        if (sourceItemId == null || targetItemId == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.moveItemById === "function"
            ? component.moveItemById(sourceItemId, targetItemId, payload.position)
            : false;
    }

    acceptSelectItem(event) {
        let payload = this.resolveIntentMeta(event);
        let itemId = payload != null && typeof payload.itemId === "string"
            ? payload.itemId
            : null;
        if (itemId == null) {
            return false;
        }

        let component = this.getComponent();
        if (component == null || typeof component.selectItemById !== "function") {
            return false;
        }
        if (typeof component.getSelectedItemId === "function" && component.getSelectedItemId() === itemId) {
            return true;
        }
        return component.selectItemById(itemId);
    }

    acceptUpdateItem(event) {
        let payload = this.resolveIntentMeta(event);
        let itemId = payload != null && typeof payload.itemId === "string"
            ? payload.itemId
            : null;
        let patch = payload != null && isPlainObject(payload.patch)
            ? payload.patch
            : null;
        if (itemId == null || patch == null) {
            return false;
        }

        let component = this.getComponent();
        return component != null && typeof component.updateItemById === "function"
            ? component.updateItemById(itemId, patch)
            : false;
    }

    resolveIntentMeta(event) {
        return this.resolveMessageMeta(event) || {};
    }
}
