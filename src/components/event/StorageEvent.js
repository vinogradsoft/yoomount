import Event from "./Event";

export default class StorageEvent extends Event {

    constructor(source, eventType, data) {
        super(source);
        this.eventType = eventType;
        this.data = data;
    }

    getType() {
        return this.eventType;
    }

    getData() {
        return this.data;
    }
}