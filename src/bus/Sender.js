

export default class Sender {

    constructor(queue) {
        this.queue = queue;
    }

    sendMessage(e) {
        this.queue.postMessage(e);
    }

}

