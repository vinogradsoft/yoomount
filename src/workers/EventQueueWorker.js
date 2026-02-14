/**
 * EventQueueWorker
 * 
 * Воркер для управления очередью событий.
 * Используется Bus.js для асинхронной диспетчеризации сообщений.
 * 
 * Формат входящего сообщения: { head: string, body: object }
 * Формат исходящего сообщения: body (отправляется как есть)
 */

/**
 * Простая FIFO очередь
 */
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

/**
 * Менеджер очереди (Singleton)
 */
class QueueManager {
    constructor(queue) {
        this.queue = queue;
    }

    execute(event) {
        // Создаём копию body чтобы не мутировать оригинал
        const body = Object.assign({}, event.body);
        
        // Если body не имеет name, но есть head, используем head как name
        // Это нужно для совместимости с Dispatcher который проверяет message.name
        if (!body.name && event.head) {
            body.name = event.head;
        }
        
        this.queue.add(body);
        
        // Запускаем обработку очереди асинхронно
        setTimeout(() => this.queuePosts(), 0);
    }

    queuePosts() {
        while (true) {
            const item = this.queue.poll();
            if (item == null) {
                break;
            }
            // Отправляем body обратно в основной поток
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

// Инициализация
const queue = new Queue();
const manager = QueueManager.createQueueManager(queue);

/**
 * Обработчик сообщений от основного потока
 */
self.addEventListener('message', function (e) {
    const data = e.data;
    manager.execute(data);
}, false);

console.log('[EventQueueWorker] Initialized');
