import Event from "./Event";


export default class PropertyEvent extends Event {
    constructor(source, propName, oldValue, newValue) {
        super(source);
        this.oldValue = oldValue;
        this.newValue = newValue;
        this.propName = propName;
    }

    getOldValue() {
        return this.oldValue;
    }

    getNewValue() {
        return this.newValue;
    }

    getPropertyName() {
        return this.propName;
    }
}