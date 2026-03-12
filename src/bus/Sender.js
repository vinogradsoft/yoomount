import {traceBusSend} from "./BusTrace";
import {recordBusSend} from "./BusRecorder";

export default class Sender {

    constructor(queueTransport, {bus = null} = {}) {
        this.queueTransport = queueTransport;
        this.bus = bus;
    }

    getBus() {
        return this.bus;
    }

    sendMessage(event) {
        traceBusSend(event);
        recordBusSend(event, {bus: this.bus});
        this.queueTransport.postMessage(event);
    }

}
