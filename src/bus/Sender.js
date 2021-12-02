export default class Sender {

    constructor(queue) {
        this.queue = queue;
    }

    sendMessage(event) {
        this.queue.postMessage(event);
    }

}
