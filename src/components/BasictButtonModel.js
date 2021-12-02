import ModelEvent from "./event/ModelEvent";
/**
 * TODO: Создан для будущего рефакторинга
 */
export default class BasictButtonModel {

    constructor() {
        this.stateChangeListeners = new Map();
        this.enabled = true;
    }

    setActionCommand(command) {
        if (this.command === command) {
            return;
        }
        this.command = command;
    }

    getActionCommand() {
        return this.command;
    }

    setSelected(select) {
        if (select === this.isSelected()) {
            return;
        }
        this.select = select;
        let e = new ModelEvent(this, {select: select}, 'SELECTED');
        this.fireStateChanged(e);
    }

    isSelected() {
        return this.select;
    }

    setEnabled(enable) {
        if (this.isEnabled() === enable) {
            return;
        }
        this.enabled = enable;
        let e = new ModelEvent(this, {enable: enable}, 'ENABLED');
        this.fireStateChanged(e);
    }

    isEnabled() {
        return this.enabled;
    }

    addStateChangedListener(l) {
        this.stateChangeListeners.set(l, l);
    }

    removeStateChangedListener(l) {
        this.stateChangeListeners.delete(l);
    }

    fireStateChanged(e) {
        for (let [key, listener] of this.stateChangeListeners) {
            listener.stateChanged(e);
        }
    }
}