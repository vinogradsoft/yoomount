import Event from "./Event";

export default class ModelEvent extends Event {

    constructor(source, data, type) {
        super(source);
        this.data = data;
        this.type = type;
    }

    getData() {
        return this.data;
    }

    getEventType() {
        return this.type;
    }

}