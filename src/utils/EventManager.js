import DomElement from './DomElement.js';

/**
 * Централизованный менеджер событий
 * Расширяет возможности DomElement для сложных сценариев
 * Особенно полезен для:
 * - Событий которые не bubble (focus, blur)
 * - Делегирования на динамически добавляемые элементы
 * - Живых коллекций с авто-очисткой
 */
class EventManager {
    constructor() {
        // Хранилище: Map<element, Map<eventType, Set<handlerInfo>>>
        this._handlers = new WeakMap();
        
        // Для отслеживания делегированных событий
        this._delegated = new WeakMap();
        
        // MutationObserver для авто-очистки
        this._observer = null;
        this._initMutationObserver();
    }

    /**
     * Инициализация MutationObserver для отслеживания удалённых элементов
     * @private
     */
    _initMutationObserver() {
        if (typeof MutationObserver === 'undefined') return;

        this._observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.removedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        this._cleanupElement(node);
                    }
                });
            });
        });

        // Наблюдаем за body
        if (document.body) {
            this._observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        } else {
            // Если body ещё не готов, ждём
            document.addEventListener('DOMContentLoaded', () => {
                this._observer.observe(document.body, {
                    childList: true,
                    subtree: true
                });
            });
        }
    }

    /**
     * Очистка обработчиков для удалённого элемента
     * @private
     */
    _cleanupElement(element) {
        // Удаляем все обработчики для этого элемента
        if (this._handlers.has(element)) {
            const events = this._handlers.get(element);
            events.forEach((handlers, eventType) => {
                handlers.forEach((info) => {
                    element.removeEventListener(eventType, info.wrappedHandler);
                });
            });
            this._handlers.delete(element);
        }

        // Рекурсивно для детей
        if (element.children) {
            Array.from(element.children).forEach(child => this._cleanupElement(child));
        }
    }

    /**
     * Получить или создать Map событий для элемента
     * @private
     */
    _getEventMap(element, create = false) {
        if (!this._handlers.has(element) && create) {
            this._handlers.set(element, new Map());
        }
        return this._handlers.get(element);
    }

    /**
     * Проверить, нужен ли capture для события
     * @private
     */
    _needsCapture(eventType) {
        // События которые не bubble
        const nonBubbling = ['focus', 'blur', 'focusin', 'focusout', 
                            'scroll', 'resize', 'load', 'unload'];
        return nonBubbling.includes(eventType);
    }

    /**
     * Создать обёртку для делегирования
     * @private
     */
    _createDelegatedHandler(selector, handler, parent) {
        return (event) => {
            // Ищем ближайший элемент соответствующий селектору
            // начиная от target и вверх до parent
            let target = event.target;
            
            while (target && target !== parent) {
                if (target.matches && target.matches(selector)) {
                    // Создаём прокси-объект event с модифицированным currentTarget
                    const proxiedEvent = new Proxy(event, {
                        get(obj, prop) {
                            return prop === 'currentTarget' ? target : obj[prop];
                        }
                    });
                    
                    handler.call(target, proxiedEvent);
                    return;
                }
                target = target.parentElement;
            }
        };
    }

    /**
     * Добавить обработчик события
     * @param {Element|DomElement|string} element
     * @param {string} eventType
     * @param {string|Function} selector - селектор для делегирования или обработчик
     * @param {Function} [handler] - обработчик (если есть селектор)
     * @returns {Function} функция для отписки
     */
    on(element, eventType, selector, handler) {
        // Разбор аргументов
        if (typeof selector === 'function') {
            handler = selector;
            selector = null;
        }

        // Разрешаем элемент
        let el;
        if (element instanceof DomElement) {
            el = element.get();
        } else if (typeof element === 'string') {
            el = document.querySelector(element);
        } else {
            el = element;
        }

        if (!el) {
            console.warn('EventManager.on: элемент не найден', element);
            return () => {};
        }

        const useCapture = this._needsCapture(eventType);
        let wrappedHandler;

        if (selector) {
            // Делегированное событие
            wrappedHandler = this._createDelegatedHandler(selector, handler, el);
        } else {
            wrappedHandler = handler;
        }

        // Сохраняем информацию
        const eventMap = this._getEventMap(el, true);
        if (!eventMap.has(eventType)) {
            eventMap.set(eventType, new Set());
        }

        const handlerInfo = {
            selector,
            originalHandler: handler,
            wrappedHandler,
            useCapture
        };

        eventMap.get(eventType).add(handlerInfo);

        // Добавляем слушатель
        el.addEventListener(eventType, wrappedHandler, useCapture);

        // Возвращаем функцию отписки
        return () => this.off(el, eventType, selector, handler);
    }

    /**
     * Удалить обработчик события
     * @param {Element|DomElement} element
     * @param {string} eventType
     * @param {string|Function} [selector]
     * @param {Function} [handler]
     */
    off(element, eventType, selector, handler) {
        if (typeof selector === 'function') {
            handler = selector;
            selector = null;
        }

        let el;
        if (element instanceof DomElement) {
            el = element.get();
        } else {
            el = element;
        }

        if (!el) return;

        const eventMap = this._getEventMap(el);
        if (!eventMap || !eventMap.has(eventType)) return;

        const handlers = eventMap.get(eventType);
        const toRemove = [];

        handlers.forEach((info) => {
            const match = (!selector || info.selector === selector) &&
                         (!handler || info.originalHandler === handler);
            
            if (match) {
                el.removeEventListener(eventType, info.wrappedHandler, info.useCapture);
                toRemove.push(info);
            }
        });

        toRemove.forEach(info => handlers.delete(info));

        if (handlers.size === 0) {
            eventMap.delete(eventType);
        }
    }

    /**
     * Добавить обработчик на один раз
     * @param {Element|DomElement|string} element
     * @param {string} eventType
     * @param {Function} handler
     * @returns {Function} функция для отписки
     */
    once(element, eventType, handler) {
        const unsubscribe = this.on(element, eventType, (e) => {
            unsubscribe();
            handler(e);
        });
        return unsubscribe;
    }

    /**
     * Делегированное событие (синоним on с селектором)
     * @param {Element|DomElement|string} parent
     * @param {string} selector
     * @param {string} eventType
     * @param {Function} handler
     * @returns {Function}
     */
    delegate(parent, selector, eventType, handler) {
        return this.on(parent, eventType, selector, handler);
    }

    /**
     * Удалить делегированное событие
     * @param {Element|DomElement} parent
     * @param {string} selector
     * @param {string} eventType
     * @param {Function} [handler]
     */
    undelegate(parent, selector, eventType, handler) {
        this.off(parent, eventType, selector, handler);
    }

    /**
     * Вызвать событие
     * @param {Element|DomElement|string} element
     * @param {string} eventName
     * @param {*} [detail] - данные для CustomEvent
     * @param {Object} [options]
     */
    emit(element, eventName, detail, options = {}) {
        let el;
        if (element instanceof DomElement) {
            el = element.get();
        } else if (typeof element === 'string') {
            el = document.querySelector(element);
        } else {
            el = element;
        }

        if (!el) return;

        const defaultOptions = {
            bubbles: true,
            cancelable: true,
            ...options
        };

        let event;
        if (detail !== undefined) {
            event = new CustomEvent(eventName, {
                ...defaultOptions,
                detail
            });
        } else {
            event = new Event(eventName, defaultOptions);
        }

        el.dispatchEvent(event);
    }

    /**
     * Эмуляция mouseenter через делегирование
     * (mouseenter не bubble, поэтому используем mouseover с проверкой)
     * @param {Element|DomElement|string} parent
     * @param {string} selector
     * @param {Function} handler
     * @returns {Function}
     */
    onMouseEnter(parent, selector, handler) {
        return this.on(parent, 'mouseover', (e) => {
            const target = e.target.closest(selector);
            const related = e.relatedTarget;
            
            if (target && (!related || !target.contains(related))) {
                handler.call(target, e);
            }
        });
    }

    /**
     * Эмуляция mouseleave через делегирование
     * @param {Element|DomElement|string} parent
     * @param {string} selector
     * @param {Function} handler
     * @returns {Function}
     */
    onMouseLeave(parent, selector, handler) {
        return this.on(parent, 'mouseout', (e) => {
            const target = e.target.closest(selector);
            const related = e.relatedTarget;
            
            if (target && (!related || !target.contains(related))) {
                handler.call(target, e);
            }
        });
    }

    /**
     * Эмуляция focusin/focusout для старых браузеров (если нужно)
     * @param {Element|DomElement|string} parent
     * @param {string} selector
     * @param {Function} handler
     * @param {string} type - 'focusin' или 'focusout'
     * @returns {Function}
     */
    onFocusIn(parent, selector, handler, type = 'focusin') {
        // focusin/focusout bubble в современных браузерах
        // но для надёжности используем capture
        const eventType = type === 'focusin' ? 'focus' : 'blur';
        
        let el;
        if (parent instanceof DomElement) {
            el = parent.get();
        } else if (typeof parent === 'string') {
            el = document.querySelector(parent);
        } else {
            el = parent;
        }

        if (!el) return () => {};

        const wrappedHandler = (e) => {
            const target = e.target.closest?.(selector);
            if (target) {
                handler.call(target, e);
            }
        };

        el.addEventListener(eventType, wrappedHandler, true);

        return () => el.removeEventListener(eventType, wrappedHandler, true);
    }

    /**
     * Удалить все обработчики с элемента
     * @param {Element|DomElement} element
     */
    removeAll(element) {
        let el;
        if (element instanceof DomElement) {
            el = element.get();
        } else {
            el = element;
        }

        if (!el) return;

        const eventMap = this._getEventMap(el);
        if (!eventMap) return;

        eventMap.forEach((handlers, eventType) => {
            handlers.forEach((info) => {
                el.removeEventListener(eventType, info.wrappedHandler, info.useCapture);
            });
        });

        this._handlers.delete(el);
    }

    /**
     * Приостановить все обработчики (для модальных окон и т.п.)
     * @param {Element} [root] - корневой элемент (по умолчанию document)
     */
    suspend(root = document) {
        // Реализация через перехват событий
        // TODO: если потребуется
    }

    /**
     * Возобновить обработчики
     * @param {Element} [root]
     */
    resume(root = document) {
        // TODO: если потребуется
    }
}

// Синглтон для глобального использования
const eventManager = new EventManager();

export { EventManager };
export default eventManager;
