import AbstractModel from "./AbstractModel";

export default class SlotModel extends AbstractModel {

    constructor() {
        super();
    }

    setSelected(select) {
        if (select === this.isSelected()) {
            return;
        }
        this.select = select;
        this.fireStateChanged();
    }

    isSelected() {
        return this.select;
    }

    setEnabled(enable) {
        if (this.isEnabled() === enable) {
            return;
        }
        this.enabled = enable;
        this.fireStateChanged();
    }

    isEnabled() {
        return this.enabled;
    }

}