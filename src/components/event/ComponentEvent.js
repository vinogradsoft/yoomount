import Event from "./Event";


export default class ComponentEvent extends Event {
    constructor(source, data, eventType, value) {
        super(source);
        this.data = data;
        this.eventType = eventType;
        this.value = value;
    }

    getData() {
        return this.data;
    }

    getEventType() {
        return this.eventType;
    }

    getValue() {
        return this.value;
    }
}