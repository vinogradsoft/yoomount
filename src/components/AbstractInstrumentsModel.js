import ModelEvent from "./event/ModelEvent";
export default class AbstractInstrumentsModel {

    constructor() {
        this.stateChangeListeners = new Map();
    }

    getIndexOf(data) {

    }

    getIndexOfPluginRef(data) {

    }

    getItemAt(idx) {

    }

    getIndexOfId(id) {

    }

    insert(idx, item) {

    }

    remove(idx) {

    }

    getCount() {

    }

    clear() {

    }

    moveItemById(sourceId, targetId, position = "before") {

    }

    addStateChangedListener(l) {
        this.stateChangeListeners.set(l, l);
    }

    removeStateChangedListener(l) {
        this.stateChangeListeners.delete(l);
    }

    fireStateChanged(data, type) {
        let e = new ModelEvent(this, data, type);
        for (let [key, listener] of this.stateChangeListeners) {
            listener.stateChanged(e);
        }
    }
}
