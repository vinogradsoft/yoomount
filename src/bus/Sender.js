import {traceBusSend} from "./BusTrace";
import {recordBusSend} from "./BusRecorder";

export default class Sender {

    constructor(queue) {
        this.queue = queue;
    }

    sendMessage(event) {
        traceBusSend(event);
        recordBusSend(event);
        this.queue.postMessage(event);
    }

}
