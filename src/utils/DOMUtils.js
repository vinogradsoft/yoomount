import DomElement from './DomElement.js';

/**
 * @param {string|Element|DomElement|Window|Document} selector
 * @returns {DomElement}
 */
export default function $(selector) {
    return new DomElement(selector);
}

/**
 * @param {string} html
 * @returns {DocumentFragment}
 */
$.parseHTML = function(html) {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content;
};

/**
 * @param {Function} callback
 */
$.ready = function(callback) {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', callback);
    } else {
        callback();
    }
};

/**
 * @param {string} url
 * @returns {Promise<any>}
 */
$.getJSON = function(url) {
    return fetch(url)
        .then(response => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        });
};

/**
 * @param {Element} parent
 * @param {Element} child
 * @returns {boolean}
 */
$.contains = function(parent, child) {
    return parent !== child && parent.contains(child);
};

/**
 * @param {Object} target
 * @param {...Object} sources
 * @returns {Object}
 */
$.extend = function(target, ...sources) {
    return Object.assign(target, ...sources);
};

/**
 * @param {Array|Object} obj
 * @param {Function} callback
 */
$.each = function(obj, callback) {
    if (Array.isArray(obj)) {
        obj.forEach((item, index) => callback(index, item));
    } else if (obj && typeof obj === 'object') {
        Object.entries(obj).forEach(([key, value]) => callback(key, value));
    }
};

/**
 * @param {*} value
 * @returns {boolean}
 */
$.isArray = function(value) {
    return Array.isArray(value);
};

/**
 * @param {*} value
 * @returns {boolean}
 */
$.isFunction = function(value) {
    return typeof value === 'function';
};

/**
 * @param {*} value
 * @returns {boolean}
 */
$.isEmptyObject = function(value) {
    return value != null && Object.keys(value).length === 0;
};

/**
 * @param {*} obj
 * @returns {*}
 */
$.cloneDeep = function(obj) {
    return JSON.parse(JSON.stringify(obj));
};

/**
 * @param {string} tagName
 * @returns {DomElement}
 */
$.el = function(tagName) {
    return DomElement.create(tagName);
};

/**
 * @param {string} selector
 * @param {Element|DomElement} [context]
 * @returns {DomElement[]}
 */
$.findAll = function(selector, context) {
    let root = document;
    if (context) {
        root = context instanceof DomElement ? context.get() : context;
    }
    return Array.from(root.querySelectorAll(selector)).map(el => new DomElement(el));
};

/**
 * @param {string} selector
 * @param {Element|DomElement} [context]
 * @returns {DomElement|null}
 */
$.find = function(selector, context) {
    let root = document;
    if (context) {
        root = context instanceof DomElement ? context.get() : context;
    }
    const found = root.querySelector(selector);
    return found ? new DomElement(found) : null;
};

export { DomElement };
