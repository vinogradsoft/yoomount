import {traceBusSend} from "./BusTrace";

export default class Sender {

    constructor(queue) {
        this.queue = queue;
    }

    sendMessage(event) {
        traceBusSend(event);
        this.queue.postMessage(event);
    }

}
