import ModelEvent from "./event/ModelEvent";

export default class SelectedInstrumentsModel {

    constructor() {
        this.selectedIndex = -1;
        this.disabledIds = [];
        this.stateChangeListeners = new Map();
    }

    getDisabledIds() {
        return this.disabledIds;
    }

    addDisabledIds(ids) {
        if (!Array.isArray(ids) || ids.length === 0) {
            return;
        }

        let indexes = this.disabledIds;
        let newDisabled = [];
        this.disabledIds = this.disabledIds.concat(ids.filter(function (element) {
            if (indexes.indexOf(element) === -1) {
                newDisabled.push(element);
                return true;
            }
            return false;
        }));

        if (newDisabled.length > 0) {
            let event = new ModelEvent(this, {ids: newDisabled}, 'ADDED_DISABLED');
            this.fireStateChanged(event);
        }
    }

    addDisabledId(id) {
        let idx = this.disabledIds.indexOf(id);
        if (idx === -1) {
            this.disabledIds.push(id);
            let event = new ModelEvent(this, {ids: [id]}, 'ADDED_DISABLED');
            this.fireStateChanged(event);
        }
    }

    removeDisabledIds(ids) {
        if (!Array.isArray(ids) || ids.length === 0) {
            return;
        }

        let removedDisabled = [];
        this.disabledIds = this.disabledIds.filter(function (element) {
            if (ids.indexOf(element) !== -1) {
                removedDisabled.push(element);
                return false;
            }
            return true;
        });

        if (removedDisabled.length > 0) {
            let event = new ModelEvent(this, {ids: removedDisabled}, 'REMOVE_DISABLED');
            this.fireStateChanged(event);
        }
    }

    removeDisabledId(id) {
        let idx = this.disabledIds.indexOf(id);
        if (idx !== -1) {
            this.disabledIds.splice(idx, 1);
            let event = new ModelEvent(this, {ids: [id]}, 'REMOVE_DISABLED');
            this.fireStateChanged(event);
        }
    }

    getSelectedIndex() {
        return this.selectedIndex;
    }

    setSelectedIndex(index) {
        let oldSelectIndex = this.selectedIndex;
        this.selectedIndex = index;
        let event = new ModelEvent(this, {index: index, oldIndex: oldSelectIndex}, 'SET_SELECT');
        this.fireStateChanged(event);
    }

    clearSelection() {
        let oldValue = this.selectedIndex;
        this.selectedIndex = -1;
        let event = new ModelEvent(this, {index: oldValue}, 'REMOVE_SELECT');
        this.fireStateChanged(event);
    }

    isSelected() {
        return this.selectedIndex !== -1;
    }

    clearDisabled() {
        let oldValue = this.disabledIds;
        this.disabledIds = [];
        if (oldValue.length > 0) {
            let event = new ModelEvent(this, {ids: oldValue}, 'REMOVE_DISABLED');
            this.fireStateChanged(event);
        }
    }

    isEmptyDisabled() {
        return this.disabledIds.length === 0;
    }

    isDisabled(id) {
        return this.disabledIds.indexOf(id) !== -1;
    }

    addStateChangedListener(l) {
        this.stateChangeListeners.set(l, l);
    }

    removeStateChangedListener(l) {
        this.stateChangeListeners.delete(l);
    }

    fireStateChanged(event) {
        for (let [key, listener] of this.stateChangeListeners) {
            listener.stateChanged(event);
        }
    }
}
