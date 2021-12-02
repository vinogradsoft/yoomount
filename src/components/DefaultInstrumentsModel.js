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
        return this.items.findIndex(i => i.name === name);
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