class Queue {
    constructor() {
        this._queue = [];
    }

    add(item) {
        this._queue.push(item);
    }

    poll() {
        return this._queue.shift();
    }
}

class QueueManager {
    constructor(queue) {
        this.queue = queue;
    }

    execute(event) {
        const body = Object.assign({}, event.body);

        if (!body.name && event.head) {
            body.name = event.head;
        }
        
        this.queue.add(body);
        
        setTimeout(() => this.queuePosts(), 0);
    }

    queuePosts() {
        while (true) {
            const item = this.queue.poll();
            if (item == null) {
                break;
            }
            setTimeout(() => self.postMessage(item), 0);
        }
    }

    static createQueueManager(queue) {
        if (!QueueManager.instance) {
            QueueManager.instance = new QueueManager(queue);
        }
        return QueueManager.instance;
    }
}

const queue = new Queue();
const manager = QueueManager.createQueueManager(queue);

self.addEventListener('message', function (e) {
    const data = e.data;
    manager.execute(data);
}, false);

console.log('[QueueTransportWorker] Initialized');
