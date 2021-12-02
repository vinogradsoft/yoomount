import ModelEvent from "./event/ModelEvent";
/**
 * 
 */
export default class SelectedInstrumentsModel {

    constructor() {
        this.selectedIndex = -1;
        this.disabledIndexes = [];
        this.stateChangeListeners = new Map();
    }

    getDisabledIndexes() {
        return this.disabledIndexes;
    }

    addDisabledIndexes(ids) {
        var indexes = this.disabledIndexes;
        var newDisabled = [];
        this.disabledIndexes = this.disabledIndexes.concat(ids.filter(function (element) {
            if (indexes.indexOf(element) === -1) {
                newDisabled.push(element);
                return true;
            }
            return false;
        }));

        if (newDisabled.length > 0) {
            let evt = new ModelEvent(this, {indexes: newDisabled}, 'ADDED_DISABLED');
            this.fireStateChanged(evt);
        }
    }

    addDisabledIndex(id) {
        let idx = this.disabledIndexes.indexOf(id);
        if (idx === -1) {
            this.disabledIndexes.push(id);
            let evt = new ModelEvent(this, {indexes: [id]}, 'ADDED_DISABLED');
            this.fireStateChanged(evt);
        }
    }

    removeDisabledIndexes(ids) {
        var removedDisabled = [];
        this.disabledIndexes.filter(function (el) {
            if (ids.indexOf(el) !== -1) {
                removedDisabled.push(el);
                return true;
            }
            return false;
        });

        if (removedDisabled.length > 0) {
            let evt = new ModelEvent(this, {indexes: removedDisabled}, 'REMOVE_DISABLED');
            this.fireStateChanged(evt);
        }
    }

    removeDisabledIndex(id) {
        let idx = this.disabledIndexes.indexOf(id);
        if (idx !== -1) {
            this.disabledIndexes.splice(idx, 1);
            let evt = new ModelEvent(this, {indexes: [id]}, 'REMOVE_DISABLED');
            this.fireStateChanged(evt);
        }
    }

    getSelectedIndex() {
        return this.selectedIndex;
    }

    setSelectedIndex(index) {
        let oldSelectIndex = this.selectedIndex;
        this.selectedIndex = index;
        let evt = new ModelEvent(this, {index: index, oldIndex: oldSelectIndex}, 'SET_SELECT');
        this.fireStateChanged(evt);
    }

    clearSelection() {
        let oldValue = this.selectedIndex;
        this.selectedIndex = -1;
        let evt = new ModelEvent(this, {indexes: oldValue}, 'REMOVE_SELECT');
        this.fireStateChanged(evt);
    }

    isSelected() {
        return this.selectedIndex !== -1;
    }

    clearDisableds() {
        let oldValue = this.disabledIndexes;
        this.disabledIndexes = [];
        if (oldValue.length > 0) {
            let evt = new ModelEvent(this, {indexes: oldValue}, 'REMOVE_DISABLED');
            this.fireStateChanged(evt);
        }
    }

    isEmptyDisabled() {
        return this.disabledIndexes.length === 0;
    }

    isDisabled(id) {
        return this.disabledIndexes.indexOf(id) !== -1;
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