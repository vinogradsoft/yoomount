import AbstractInstrumentsModel from "./AbstractInstrumentsModel";
import {
    isSameHostedPluginRef,
    normalizeHostedPluginRef
} from "./HostedPluginReference";

function resolveItemPluginRef(item = null) {
    if (item == null || typeof item !== "object") {
        return null;
    }

    if (item.command != null && typeof item.command === "object" && !Array.isArray(item.command)) {
        return null;
    }

    return normalizeHostedPluginRef(item.target);
}

export default class DefaultInstrumentsModel extends AbstractInstrumentsModel {

    constructor() {
        super();
        this.items = [];
    }

    addItem(item) {
        this.items.push(item);
        this.fireStateChanged({inserted: item, index: this.items.length - 1}, 'INSERT_ITEM');
    }

    getIndexOf(name) {
        if (this.items.length === 0) {
            return -1;
        }
        return this.items.findIndex(i => i.name === name);
    }

    getIndexOfPluginRef(pluginRef) {
        let target = normalizeHostedPluginRef(pluginRef);
        if (target == null || this.items.length === 0) {
            return -1;
        }

        return this.items.findIndex((item) => isSameHostedPluginRef(resolveItemPluginRef(item), target));
    }

    getIndexOfId(id) {
        if (this.items.length === 0) {
            return -1;
        }
        return this.items.findIndex(i => i.id === id);
    }

    getItemAt(idx) {
        return this.items[idx];
    }

    moveItemById(sourceId, targetId, position = "before") {
        let sourceIndex = this.getIndexOfId(sourceId);
        let targetIndex = this.getIndexOfId(targetId);
        if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) {
            return false;
        }

        let normalizedPosition = position === "after" ? "after" : "before";
        let destinationIndex = normalizedPosition === "after" ? targetIndex + 1 : targetIndex;
        if (sourceIndex < destinationIndex) {
            destinationIndex -= 1;
        }

        if (destinationIndex < 0 || destinationIndex >= this.items.length) {
            return false;
        }

        if (destinationIndex === sourceIndex) {
            return true;
        }

        let moved = this.items.splice(sourceIndex, 1)[0];
        this.items.splice(destinationIndex, 0, moved);
        this.fireStateChanged({
            item: moved,
            sourceIndex: sourceIndex,
            targetIndex: targetIndex,
            destinationIndex: destinationIndex,
            position: normalizedPosition
        }, 'MOVE_ITEM');
        return true;
    }

    insert(idx, item) {
        this.items.splice(idx, 0, item);
    }

    remove(idx) {
        return this.items.splice(idx, 1)[0];
    }

    getCount() {
        return this.items.length;
    }

    clear() {
        let oldItems = this.items;
        this.items = [];
        this.fireStateChanged({items: oldItems}, 'CLEAR_ITEMS');
    }

    insertItem(idx, item) {
        this.insert(idx, item);
        this.fireStateChanged({inserted: item, index: idx}, 'INSERT_ITEM');
    }

    removeItemAt(idx) {
        let removed = this.remove(idx);
        this.fireStateChanged({removed: removed, index: idx}, 'REMOVE_ITEM');
    }

}
