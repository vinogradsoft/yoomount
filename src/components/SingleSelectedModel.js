import AbstractModel from './AbstractModel'

export default class SingleSelectedModel extends  AbstractModel {

    constructor() {
        super();
        this.selectedIndex = -1;
    }

    getSelectedIndex() {
        return this.selectedIndex;
    }

    setSelectedIndex(index) {
        this.selectedIndex = index;
        this.fireStateChanged();
    }

    clearSelection() {
        this.selectedIndex = -1;
        this.fireStateChanged();
    }

    isSelected() {
        return this.selectedIndex !== -1;
    }

}