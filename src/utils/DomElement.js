/**
 * Класс-обёртка для DOM-элементов, совместимый с базовым API jQuery
 * Позволяет использовать чейнинг и привычные методы без зависимости от jQuery
 */
export default class DomElement {
    /**
     * Хранилище данных для всех экземпляров (WeakMap для автоматической очистки)
     * @type {WeakMap<Element, Map>}
     */
    static _dataStore = new WeakMap();

    /**
     * Хранилище обработчиков событий для делегирования
     * @type {WeakMap<Element, Map<string, Array>>}
     */
    static _eventStore = new WeakMap();

    /**
     * @param {string|Element|DomElement|Node} selector - CSS селектор, HTML строка, DOM элемент или DomElement
     */
    constructor(selector) {
        this._el = null;
        this._init(selector);
    }

    /**
     * Инициализация элемента
     * @private
     */
    _init(selector) {
        if (!selector) {
            return;
        }

        // Если уже DomElement - извлекаем нативный элемент
        if (selector instanceof DomElement) {
            this._el = selector._el;
            return;
        }

        // Если DOM элемент - используем напрямую
        if (selector instanceof Element || selector instanceof Document || selector instanceof Window) {
            this._el = selector;
            return;
        }

        // Если строка - проверяем HTML или селектор
        if (typeof selector === 'string') {
            const trimmed = selector.trim();
            
            // Если начинается с < - это HTML
            if (trimmed.startsWith('<') && trimmed.endsWith('>')) {
                this._el = DomElement._parseHTML(trimmed);
            } else {
                // Иначе считаем CSS селектором
                this._el = document.querySelector(trimmed);
            }
        }
    }

    /**
     * Парсит HTML строку в DOM элемент
     * @private
     * @param {string} html
     * @returns {Element}
     */
    static _parseHTML(html) {
        const template = document.createElement('template');
        template.innerHTML = html.trim();
        return template.content.firstChild;
    }

    /**
     * Создаёт элемент из HTML строки
     * @static
     * @param {string} html
     * @returns {DomElement}
     */
    static fromHTML(html) {
        return new DomElement(html);
    }

    /**
     * Создаёт DOM элемент с указанным тегом
     * @static
     * @param {string} tagName
     * @returns {DomElement}
     */
    static create(tagName) {
        return new DomElement(document.createElement(tagName));
    }

    /**
     * Получить нативный DOM элемент
     * @returns {Element|null}
     */
    get() {
        return this._el;
    }

    /**
     * Получить id элемента
     * @returns {string|undefined}
     */
    getId() {
        return this._el?.id;
    }

    /**
     * Проверить, существует ли элемент
     * @returns {boolean}
     */
    exists() {
        return this._el !== null;
    }

    // ==================== МАНИПУЛЯЦИИ АТРИБУТАМИ ====================

    /**
     * Получить/установить атрибут
     * @param {string} name
     * @param {string|number|null} [value]
     * @returns {string|DomElement|null}
     */
    attr(name, value) {
        if (!this._el) return value === undefined ? null : this;

        if (value === undefined) {
            return this._el.getAttribute(name);
        }

        if (value === null) {
            this._el.removeAttribute(name);
        } else {
            this._el.setAttribute(name, String(value));
        }
        return this;
    }

    /**
     * Удалить атрибут
     * @param {string} name
     * @returns {DomElement}
     */
    removeAttr(name) {
        if (this._el) {
            this._el.removeAttribute(name);
        }
        return this;
    }

    /**
     * Проверить наличие атрибута
     * @param {string} name
     * @returns {boolean}
     */
    hasAttr(name) {
        return this._el ? this._el.hasAttribute(name) : false;
    }

    // ==================== CSS СТИЛИ ====================

    /**
     * Получить/установить CSS свойство
     * @param {string|Object} prop
     * @param {string|number} [value]
     * @returns {string|DomElement}
     */
    css(prop, value) {
        if (!this._el) return value === undefined ? '' : this;

        if (typeof prop === 'object') {
            // Установка нескольких свойств
            Object.entries(prop).forEach(([key, val]) => {
                this._el.style[key] = val;
            });
            return this;
        }

        if (value === undefined) {
            // Получение значения
            return getComputedStyle(this._el)[prop];
        }

        // Установка одного свойства
        this._el.style[prop] = value;
        return this;
    }

    // ==================== КЛАССЫ ====================

    /**
     * Добавить CSS класс(ы)
     * @param {...string} classes
     * @returns {DomElement}
     */
    addClass(...classes) {
        if (this._el && classes.length > 0) {
            // Поддержка строки с пробелами: addClass('a b c')
            const allClasses = classes.flatMap(c => c.split(/\s+/).filter(Boolean));
            this._el.classList.add(...allClasses);
        }
        return this;
    }

    /**
     * Удалить CSS класс(ы)
     * @param {...string} classes
     * @returns {DomElement}
     */
    removeClass(...classes) {
        if (this._el && classes.length > 0) {
            const allClasses = classes.flatMap(c => c.split(/\s+/).filter(Boolean));
            this._el.classList.remove(...allClasses);
        }
        return this;
    }

    /**
     * Переключить CSS класс
     * @param {string} className
     * @param {boolean} [force]
     * @returns {DomElement}
     */
    toggleClass(className, force) {
        if (this._el) {
            this._el.classList.toggle(className, force);
        }
        return this;
    }

    /**
     * Проверить наличие CSS класса
     * @param {string} className
     * @returns {boolean}
     */
    hasClass(className) {
        return this._el ? this._el.classList.contains(className) : false;
    }

    // ==================== HTML / ТЕКСТ ====================

    /**
     * Получить/установить innerHTML
     * @param {string|number|DomElement|Element} [content]
     * @returns {string|DomElement}
     */
    html(content) {
        if (!this._el) return content === undefined ? '' : this;

        if (content === undefined) {
            return this._el.innerHTML;
        }

        if (content instanceof DomElement) {
            this._el.innerHTML = '';
            this._el.appendChild(content._el.cloneNode(true));
        } else if (content instanceof Element) {
            this._el.innerHTML = '';
            this._el.appendChild(content.cloneNode(true));
        } else {
            this._el.innerHTML = String(content);
        }
        return this;
    }

    /**
     * Получить/установить textContent
     * @param {string|number} [content]
     * @returns {string|DomElement}
     */
    text(content) {
        if (!this._el) return content === undefined ? '' : this;

        if (content === undefined) {
            return this._el.textContent;
        }

        this._el.textContent = String(content);
        return this;
    }

    /**
     * Очистить содержимое
     * @returns {DomElement}
     */
    empty() {
        if (this._el) {
            this._el.innerHTML = '';
        }
        return this;
    }

    // ==================== ВСТАВКА ЭЛЕМЕНТОВ ====================

    /**
     * Вставить текущий элемент внутрь parent (в конец)
     * @param {string|Element|DomElement} parent
     * @returns {DomElement}
     */
    appendTo(parent) {
        if (!this._el) return this;

        const parentEl = DomElement._resolveElement(parent);
        if (parentEl) {
            parentEl.appendChild(this._el);
        }
        return this;
    }

    /**
     * Добавить дочерний элемент в конец
     * @param {string|Element|DomElement|Array} child
     * @returns {DomElement}
     */
    append(child) {
        if (!this._el || !child) return this;

        if (Array.isArray(child)) {
            child.forEach(c => this.append(c));
            return this;
        }

        if (child instanceof DomElement) {
            if (child._el) this._el.appendChild(child._el);
        } else if (child instanceof Element) {
            this._el.appendChild(child);
        } else if (typeof child === 'string') {
            // Если строка начинается с < - парсим как HTML
            if (child.trim().startsWith('<')) {
                const temp = DomElement._parseHTML(child);
                if (temp) this._el.appendChild(temp);
            } else {
                this._el.appendChild(document.createTextNode(child));
            }
        }
        return this;
    }

    /**
     * Добавить дочерний элемент в начало
     * @param {string|Element|DomElement} child
     * @returns {DomElement}
     */
    prepend(child) {
        if (!this._el || !child) return this;

        if (child instanceof DomElement) {
            if (child._el) this._el.insertBefore(child._el, this._el.firstChild);
        } else if (child instanceof Element) {
            this._el.insertBefore(child, this._el.firstChild);
        } else if (typeof child === 'string') {
            if (child.trim().startsWith('<')) {
                const temp = DomElement._parseHTML(child);
                if (temp) this._el.insertBefore(temp, this._el.firstChild);
            } else {
                this._el.insertBefore(document.createTextNode(child), this._el.firstChild);
            }
        }
        return this;
    }

    /**
     * Удалить элемент из DOM
     * @returns {DomElement}
     */
    remove() {
        if (this._el && this._el.parentNode) {
            this._el.parentNode.removeChild(this._el);
        }
        return this;
    }

    /**
     * Клонировать элемент
     * @param {boolean} [deep=true]
     * @returns {DomElement}
     */
    clone(deep = true) {
        if (!this._el) return new DomElement(null);
        
        const cloned = this._el.cloneNode(deep);
        const wrapped = new DomElement(cloned);
        
        // Копируем данные если глубокое клонирование
        if (deep) {
            const data = DomElement._dataStore.get(this._el);
            if (data) {
                DomElement._dataStore.set(cloned, new Map(data));
            }
        }
        
        return wrapped;
    }

    /**
     * Заменить текущий элемент новым
     * @param {Element|DomElement} newElement
     * @returns {DomElement}
     */
    replaceWith(newElement) {
        if (!this._el) return this;

        const newEl = DomElement._resolveElement(newElement);
        if (newEl && this._el.parentNode) {
            this._el.parentNode.replaceChild(newEl, this._el);
        }
        return this;
    }

    // ==================== ПОИСК ====================

    /**
     * Найти первый элемент внутри текущего
     * @param {string} selector
     * @returns {DomElement|null}
     */
    find(selector) {
        if (!this._el) return null;
        const found = this._el.querySelector(selector);
        return found ? new DomElement(found) : null;
    }

    /**
     * Найти все элементы внутри текущего
     * @param {string} selector
     * @returns {DomElement[]}
     */
    findAll(selector) {
        if (!this._el) return [];
        return Array.from(this._el.querySelectorAll(selector)).map(el => new DomElement(el));
    }

    /**
     * Найти ближайший предок по селектору
     * @param {string} selector
     * @returns {DomElement|null}
     */
    closest(selector) {
        if (!this._el) return null;
        const found = this._el.closest(selector);
        return found ? new DomElement(found) : null;
    }

    /**
     * Получить родительский элемент
     * @returns {DomElement|null}
     */
    parent() {
        if (!this._el || !this._el.parentElement) return null;
        return new DomElement(this._el.parentElement);
    }

    /**
     * Get all ancestor elements, optionally filtered by selector
     * @param {string} [selector] - CSS selector to filter ancestors
     * @returns {DomElement[]}
     */
    parents(selector) {
        if (!this._el) return [];
        
        const result = [];
        let current = this._el.parentElement;
        
        while (current) {
            if (!selector || current.matches(selector)) {
                result.push(new DomElement(current));
            }
            current = current.parentElement;
        }
        
        return result;
    }

    /**
     * Получить дочерние элементы
     * @returns {DomElement[]}
     */
    children() {
        if (!this._el) return [];
        return Array.from(this._el.children).map(el => new DomElement(el));
    }

    /**
     * Получить соседние элементы
     * @returns {DomElement[]}
     */
    siblings() {
        if (!this._el || !this._el.parentElement) return [];
        return Array.from(this._el.parentElement.children)
            .filter(el => el !== this._el)
            .map(el => new DomElement(el));
    }

    /**
     * Получить следующий соседний элемент
     * @returns {DomElement|null}
     */
    next() {
        if (!this._el) return null;
        const next = this._el.nextElementSibling;
        return next ? new DomElement(next) : null;
    }

    /**
     * Получить предыдущий соседний элемент
     * @returns {DomElement|null}
     */
    prev() {
        if (!this._el) return null;
        const prev = this._el.previousElementSibling;
        return prev ? new DomElement(prev) : null;
    }

    // ==================== СОБЫТИЯ ====================

    /**
     * Добавить обработчик события
     * Supports: .on(event, handler), .on(event, selector, handler), .on(event, selector, data, handler)
     * @param {string} event - event name
     * @param {string|Object|Function} selector - selector, data, or handler
     * @param {Object|Function} [data] - data or handler
     * @param {Function} [handler] - handler
     * @returns {DomElement}
     */
    on(event, selector, data, handler) {
        if (!this._el) return this;

        // Parse arguments - jQuery style
        let selectorStr = null;
        let eventData = null;
        let eventHandler = null;

        if (arguments.length === 2) {
            // .on(event, handler)
            eventHandler = selector;
        } else if (arguments.length === 3) {
            // .on(event, selector, handler) OR .on(event, data, handler)
            if (typeof selector === 'string') {
                selectorStr = selector;
                eventHandler = data;
            } else if (typeof selector === 'object' && selector !== null) {
                eventData = selector;
                eventHandler = data;
            } else if (typeof selector === 'function') {
                eventHandler = selector;
            }
        } else if (arguments.length >= 4) {
            // .on(event, selector, data, handler)
            selectorStr = (typeof selector === 'string') ? selector : null;
            eventData = data;
            eventHandler = handler;
        }

        // Validate handler
        if (typeof eventHandler !== 'function') {
            console.warn('DomElement.on: handler is not a function', {
                eventHandler,
                selector,
                data,
                handler,
                argCount: arguments.length,
                selectorStr,
                eventData
            });
            return this;
        }

        let handlerWithData = eventHandler;
        if (eventData) {
            handlerWithData = function (e) {
                e.data = eventData;
                return eventHandler.call(this, e);
            };
        }

        let wrappedHandler = handlerWithData;
        if (selectorStr) {
            wrappedHandler = this._createDelegatedHandler(selectorStr, handlerWithData);
        }

        // Store for off()
        this._storeHandler(event, selectorStr, eventHandler, wrappedHandler);

        this._el.addEventListener(event, wrappedHandler);
        return this;
    }

    /**
     * Удалить обработчик события
     * @param {string} event
     * @param {string|Function} [selector]
     * @param {Function} [handler]
     * @returns {DomElement}
     */
    off(event, selector, handler) {
        if (!this._el) return this;

        if (typeof selector === 'function') {
            handler = selector;
            selector = null;
        }

        const handlers = this._getHandlers(event, selector, handler);
        handlers.forEach(h => {
            this._el.removeEventListener(event, h);
        });

        return this;
    }

    /**
     * Добавить обработчик на один раз
     * @param {string} event
     * @param {Function} handler
     * @returns {DomElement}
     */
    one(event, handler) {
        if (!this._el) return this;

        const onceHandler = (e) => {
            handler(e);
            this.off(event, onceHandler);
        };

        return this.on(event, onceHandler);
    }

    /**
     * Вызвать событие
     * @param {string} eventName
     * @param {*} [detail]
     * @returns {DomElement}
     */
    trigger(eventName, detail) {
        if (!this._el) return this;

        let event;
        if (detail !== undefined) {
            event = new CustomEvent(eventName, { detail, bubbles: true });
        } else {
            event = new Event(eventName, { bubbles: true });
        }
        
        this._el.dispatchEvent(event);
        return this;
    }

    /**
     * Создать обработчик с делегированием
     * @private
     */
    _createDelegatedHandler(selectorStr, handler) {
        return (event) => {
            const eventTarget = event.target instanceof Element
                ? event.target
                : event.target && event.target.parentElement;
            if (!eventTarget || typeof eventTarget.closest !== 'function') {
                return;
            }

            const target = eventTarget.closest(selectorStr);
            if (!target) {
                return;
            }

            const root = this._el;
            const inRoot = root && typeof root.contains === 'function'
                ? root.contains(target)
                : root === target;
            if (!inRoot) {
                return;
            }

            const wrappedEvent = new Proxy(event, {
                get(obj, prop) {
                    if (prop === 'currentTarget') {
                        return target;
                    }
                    const value = obj[prop];
                    if (typeof value === 'function') {
                        return value.bind(obj);
                    }
                    return value;
                }
            });
            handler.call(target, wrappedEvent);
        };
    }

    /**
     * Сохранить обработчик
     * @private
     */
    _storeHandler(event, selector, originalHandler, wrappedHandler) {
        if (!DomElement._eventStore.has(this._el)) {
            DomElement._eventStore.set(this._el, new Map());
        }
        
        const elEvents = DomElement._eventStore.get(this._el);
        if (!elEvents.has(event)) {
            elEvents.set(event, []);
        }
        
        elEvents.get(event).push({
            selector,
            originalHandler,
            wrappedHandler
        });
    }

    /**
     * Получить сохранённые обработчики
     * @private
     */
    _getHandlers(event, selector, originalHandler) {
        const elEvents = DomElement._eventStore.get(this._el);
        if (!elEvents || !elEvents.has(event)) return [];

        const handlers = elEvents.get(event);
        
        if (!selector && !originalHandler) {
            // Удалить все обработчики этого события
            const result = handlers.map(h => h.wrappedHandler);
            elEvents.delete(event);
            return result;
        }

        const toRemove = [];
        const remaining = [];
        
        handlers.forEach(h => {
            const match = (!selector || h.selector === selector) &&
                         (!originalHandler || h.originalHandler === originalHandler);
            if (match) {
                toRemove.push(h.wrappedHandler);
            } else {
                remaining.push(h);
            }
        });
        
        if (remaining.length === 0) {
            elEvents.delete(event);
        } else {
            elEvents.set(event, remaining);
        }
        
        return toRemove;
    }

    // ==================== УТИЛИТЫ ====================

    /**
     * Установить фокус
     * @returns {DomElement}
     */
    focus() {
        if (this._el && this._el.focus) {
            this._el.focus();
        }
        return this;
    }

    /**
     * Снять фокус
     * @returns {DomElement}
     */
    blur() {
        if (this._el && this._el.blur) {
            this._el.blur();
        }
        return this;
    }

    /**
     * Показать элемент (display = '')
     * @returns {DomElement}
     */
    show() {
        if (this._el) {
            this._el.style.display = '';
        }
        return this;
    }

    /**
     * Скрыть элемент (display = 'none')
     * @returns {DomElement}
     */
    hide() {
        if (this._el) {
            this._el.style.display = 'none';
        }
        return this;
    }

    /**
     * Получить/установить данные
     * @param {string} key
     * @param {*} [value]
     * @returns {*|DomElement}
     */
    data(key, value) {
        if (!this._el) return value === undefined ? undefined : this;

        if (!DomElement._dataStore.has(this._el)) {
            DomElement._dataStore.set(this._el, new Map());
        }

        const dataMap = DomElement._dataStore.get(this._el);

        if (value === undefined) {
            return dataMap.get(key);
        }

        dataMap.set(key, value);
        return this;
    }

    /**
     * Получить ширину элемента
     * @returns {number}
     */
    width() {
        if (!this._el) return 0;
        return this._el.getBoundingClientRect().width;
    }

    /**
     * Получить высоту элемента
     * @returns {number}
     */
    height() {
        if (!this._el) return 0;
        return this._el.getBoundingClientRect().height;
    }

    /**
     * Получить позицию элемента
     * @returns {{top: number, left: number}}
     */
    offset() {
        if (!this._el) return { top: 0, left: 0 };
        const rect = this._el.getBoundingClientRect();
        return {
            top: rect.top + window.scrollY,
            left: rect.left + window.scrollX
        };
    }

    /**
     * Получить/установить value (для форм)
     * @param {string} [value]
     * @returns {string|DomElement}
     */
    val(value) {
        if (!this._el) return value === undefined ? '' : this;
        
        if (value === undefined) {
            return this._el.value || '';
        }
        
        this._el.value = value;
        return this;
    }

    // ==================== СТАТИЧЕСКИЕ УТИЛИТЫ ====================

    /**
     * Разрешить элемент из разных типов
     * @private
     * @param {string|Element|DomElement} element
     * @returns {Element|null}
     */
    static _resolveElement(element) {
        if (element instanceof DomElement) {
            return element._el;
        }
        if (element instanceof Element) {
            return element;
        }
        if (typeof element === 'string') {
            return document.querySelector(element);
        }
        return null;
    }
}
