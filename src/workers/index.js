/**
 * Workers Index
 * 
 * Центральная точка импорта для всех воркеров проекта.
 * 
 * Основной воркер - EventDispatcherWorker (EDT):
 * Реализует паттерн Event Dispatch Thread для асинхронной обработки
 * событий бизнес-логики без блокировки UI потока.
 */

/**
 * Создаёт Event Dispatcher Thread (EDT)
 * Этот воркер обрабатывает события бизнес-логики в отдельном потоке,
 * гарантируя последовательную (FIFO) обработку и неблокирующий UI.
 * 
 * @returns {Worker} Экземпляр Web Worker
 */
export function createEventDispatcher() {
    return new Worker(new URL('./EventDispatcherWorker.js', import.meta.url));
}

/**
 * Фабрика для создания воркеров
 */
export const WorkerFactory = {
    /**
     * Создать Event Dispatcher Thread (EDT)
     * Основной воркер для диспетчеризации событий бизнес-логики.
     * 
     * @returns {Worker}
     */
    createEventDispatcher() {
        return createEventDispatcher();
    },

    /**
     * @deprecated Используйте createEventDispatcher()
     * Оставлено для обратной совместимости
     */
    createEventQueue() {
        return createEventDispatcher();
    }
};

export default WorkerFactory;
