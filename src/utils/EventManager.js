import DomElement from './DomElement.js';

class EventManager {
    constructor() {
        this._handlers = new WeakMap();
        
        this._delegated = new WeakMap();
        
        this._observer = null;
        this._initMutationObserver();
    }

    /**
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

        if (document.body) {
            this._observer.observe(document.body, {
                childList: true,
                subtree: true
            });
        } else {
            document.addEventListener('DOMContentLoaded', () => {
                this._observer.observe(document.body, {
                    childList: true,
                    subtree: true
                });
            });
        }
    }

    /**
     * @private
     */
    _cleanupElement(element) {
        if (this._handlers.has(element)) {
            const events = this._handlers.get(element);
            events.forEach((handlers, eventType) => {
                handlers.forEach((info) => {
                    element.removeEventListener(eventType, info.wrappedHandler);
                });
            });
            this._handlers.delete(element);
        }
        if (element.children) {
            Array.from(element.children).forEach(child => this._cleanupElement(child));
        }
    }

    /**
     * @private
     */
    _getEventMap(element, create = false) {
        if (!this._handlers.has(element) && create) {
            this._handlers.set(element, new Map());
        }
        return this._handlers.get(element);
    }

    /**
     * @private
     */
    _needsCapture(eventType) {
        const nonBubbling = ['focus', 'blur', 'focusin', 'focusout',
                            'scroll', 'resize', 'load', 'unload'];
        return nonBubbling.includes(eventType);
    }

    /**
     * @private
     */
    _createDelegatedHandler(selector, handler, parent) {
        return (event) => {
            let target = event.target;
            
            while (target && target !== parent) {
                if (target.matches && target.matches(selector)) {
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
     * @param {Element|DomElement|string} element
     * @param {string} eventType
     * @param {string|Function} selector
     * @param {Function} [handler]
     * @returns {Function}
     */
    on(element, eventType, selector, handler) {
        if (typeof selector === 'function') {
            handler = selector;
            selector = null;
        }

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
            wrappedHandler = this._createDelegatedHandler(selector, handler, el);
        } else {
            wrappedHandler = handler;
        }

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

        el.addEventListener(eventType, wrappedHandler, useCapture);

        return () => this.off(el, eventType, selector, handler);
    }

    /**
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
     * @param {Element|DomElement|string} element
     * @param {string} eventType
     * @param {Function} handler
     * @returns {Function}
     */
    once(element, eventType, handler) {
        const unsubscribe = this.on(element, eventType, (e) => {
            unsubscribe();
            handler(e);
        });
        return unsubscribe;
    }

    /**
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
     * @param {Element|DomElement} parent
     * @param {string} selector
     * @param {string} eventType
     * @param {Function} [handler]
     */
    undelegate(parent, selector, eventType, handler) {
        this.off(parent, eventType, selector, handler);
    }

    /**
     * @param {Element|DomElement|string} element
     * @param {string} eventName
     * @param {*} [detail] - data for CustomEvent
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
     * @param {Element|DomElement|string} parent
     * @param {string} selector
     * @param {Function} handler
     * @param {string} type - 'focusin' or 'focusout'
     * @returns {Function}
     */
    onFocusIn(parent, selector, handler, type = 'focusin') {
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
     * @param {Element} [root]
     */
    suspend(root = document) {
    }

    /**
     * @param {Element} [root]
     */
    resume(root = document) {
    }
}

const eventManager = new EventManager();

export { EventManager };
export default eventManager;
