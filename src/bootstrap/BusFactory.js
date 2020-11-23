import Bus from "../bus/Bus";

export default class BusFactory {

    constructor() {
    }

    create(evntQueueUrl) {
        return new Bus();
    }

}