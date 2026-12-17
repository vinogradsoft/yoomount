import Event from "./event/Event";

export default class AbstractModel {

    constructor() {
        this.stateChangeListeners = new Map();
    }

    addStateChangedListener(listener) {
        this.stateChangeListeners.set(listener, listener);
    }

    removeStateChangedListener(listener) {
        this.stateChangeListeners.delete(listener);
    }

    getStateChangedListenerCount() {
        return this.stateChangeListeners.size;
    }

    fireStateChanged() {
        const event = new Event(this);
        for (const listener of this.stateChangeListeners.values()) {
            listener.stateChanged(event);
        }
    }
}
