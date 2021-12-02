import Event from "./event/Event";

export default class AbstractModel {

    constructor() {
        this.stateChangeListeners = new Map();
    }

    addStateChangedListener(l) {
        this.stateChangeListeners.set(l, l);
    }

    removeStateChangedListener(l) {
        this.stateChangeListeners.delete(l);
    }

    fireStateChanged() {
        let e = new Event(this);
        for (let [key, listener] of this.stateChangeListeners) {
            listener.stateChanged(e);
        }
    }
}