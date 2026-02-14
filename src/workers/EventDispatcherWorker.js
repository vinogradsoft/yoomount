/**
 * EventDispatcherWorker (EDT - Event Dispatch Thread)
 * 
 * Этот воркер реализует паттерн Event Dispatch Thread для обработки
 * событий бизнес-логики в отдельном потоке. Гарантирует, что:
 * 
 * 1. События обрабатываются последовательно (FIFO)
 * 2. UI поток не блокируется при обработке событий
 * 3. Все колбэки выполняются асинхронно
 * 
 * Используется Bus.js для асинхронной диспетчеризации сообщений плагинов.
 */

// Очередь событий FIFO
const eventQueue = [];

// Флаг обработки (защита от reentrancy)
let isProcessing = false;

// Статистика для отладки
const stats = {
    processedCount: 0,
    droppedCount: 0,
    lastEventTime: 0
};

/**
 * Получение события от основного потока (UI)
 * Формат сообщения: { head: string, body: object, context?: object }
 */
self.addEventListener('message', function (e) {
    const event = e.data;
    
    // Валидация входящего события
    if (!event || typeof event !== 'object') {
        console.warn('[EDT] Invalid event received:', event);
        stats.droppedCount++;
        return;
    }
    
    // Добавляем метаданные
    event._receivedAt = Date.now();
    event._queuePosition = eventQueue.length;
    
    // Ставим в очередь
    eventQueue.push(event);
    
    // Запускаем обработку (если не запущена)
    scheduleProcessing();
}, false);

/**
 * Планирование обработки очереди
 * Используем setTimeout(0) для yield в event loop
 */
function scheduleProcessing() {
    if (!isProcessing) {
        setTimeout(processQueue, 0);
    }
}

/**
 * Основной цикл обработки событий
 * Обрабатывает очередь до опустошения
 */
function processQueue() {
    if (isProcessing) return;
    isProcessing = true;
    
    while (eventQueue.length > 0) {
        const event = eventQueue.shift();
        
        try {
            dispatchEvent(event);
        } catch (error) {
            console.error('[EDT] Error dispatching event:', error, event);
            // Отправляем ошибку обратно в UI поток
            self.postMessage({
                type: 'error',
                error: error.message,
                originalEvent: event,
                timestamp: Date.now()
            });
        }
    }
    
    isProcessing = false;
}

/**
 * Диспетчеризация события обратно в UI поток
 * Добавляем метаданные о времени обработки
 */
function dispatchEvent(event) {
    stats.processedCount++;
    stats.lastEventTime = Date.now();
    
    // Добавляем информацию о состоянии очереди
    event.data = event.data || {};
    event.data.queueLength = eventQueue.length;
    event.data.processedAt = stats.lastEventTime;
    event.data.processingTime = event._receivedAt 
        ? event.data.processedAt - event._receivedAt 
        : 0;
    
    // Отправляем обратно в UI поток для выполнения колбэков
    // Используем setTimeout для гарантии асинхронности
    setTimeout(() => {
        self.postMessage(event);
    }, 0);
}

/**
 * Обработка команд управления от UI
 */
self.addEventListener('message', function (e) {
    const event = e.data;
    
    // Проверяем на команду управления
    if (event && event.head === 'control') {
        handleControlCommand(event.body);
    }
});

/**
 * Обработка служебных команд
 */
function handleControlCommand(cmd) {
    switch (cmd?.command) {
        case 'getStats':
            self.postMessage({
                type: 'stats',
                data: {
                    ...stats,
                    queueLength: eventQueue.length,
                    isProcessing: isProcessing,
                    memory: self.performance?.memory?.usedJSHeapSize || null
                }
            });
            break;
            
        case 'clearQueue':
            const clearedCount = eventQueue.length;
            eventQueue.length = 0;
            self.postMessage({
                type: 'control',
                result: 'queue_cleared',
                clearedCount: clearedCount
            });
            break;
            
        case 'ping':
            self.postMessage({
                type: 'control',
                result: 'pong',
                timestamp: Date.now()
            });
            break;
    }
}

// Логирование запуска
console.log('[EDT] Event Dispatch Thread started');
