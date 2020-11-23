import AbstractInstrumentsModel from "./AbstractInstrumentsModel";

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
        let idx = this.items.findIndex(i => i.name === name);
        return idx;
    }

    getIndexOfId(id) {
        if (this.items.length === 0) {
            return -1;
        }
        let idx = this.items.findIndex(i => i.id === id);
        return idx;
    }

    getItemAt(idx) {
        return this.items[idx];
    }

    insert(idx, item) {
        this.items.splice(idx, 0, item);
    }

    remove(idx) {
        let removed = this.items.splice(idx, 1)[0];
        return removed;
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