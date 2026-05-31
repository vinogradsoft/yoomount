import ModelEvent from "./event/ModelEvent";

export const HTML_SNIPPET_DEFAULT_LABEL = "HTML snippet";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

export function normalizeHtmlSnippetLabel(value) {
    return typeof value === "string" && value.trim().length > 0
        ? value.trim()
        : HTML_SNIPPET_DEFAULT_LABEL;
}

export function normalizeHtmlSnippetText(value) {
    return typeof value === "string" ? value : "";
}

function createPlainTextFromHtml(html) {
    let normalized = normalizeHtmlSnippetText(html);
    if (normalized.length < 1) {
        return "";
    }

    return normalized
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
        .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function readSourceString(source = null, propertyName, getterName) {
    if (source != null && typeof source[getterName] === "function") {
        return source[getterName]();
    }
    return source != null && typeof source === "object" ? source[propertyName] : null;
}

export function createHtmlSnippetStateConfig(source = null) {
    if (source == null || typeof source !== "object") {
        return null;
    }

    let result = {};
    let label = normalizeHtmlSnippetLabel(readSourceString(source, "label", "getLabel"));
    let description = normalizeHtmlSnippetText(readSourceString(source, "description", "getDescription"));
    let html = normalizeHtmlSnippetText(
        source != null && typeof source.getSnippetHtml === "function"
            ? source.getSnippetHtml()
            : readSourceString(source, "html", "getHtml")
    );
    let text = normalizeHtmlSnippetText(
        source != null && typeof source.getConfiguredSnippetText === "function"
            ? source.getConfiguredSnippetText()
            : source != null && typeof source.getConfiguredText === "function"
                ? source.getConfiguredText()
                : readSourceString(source, "text", "getText")
    );

    if (label !== HTML_SNIPPET_DEFAULT_LABEL) {
        result.label = label;
    }
    if (description.length > 0) {
        result.description = description;
    }
    if (html.length > 0) {
        result.html = html;
    }
    if (text.length > 0) {
        result.text = text;
    }

    return Object.keys(result).length > 0 ? result : null;
}

export default class HtmlSnippetModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.label = HTML_SNIPPET_DEFAULT_LABEL;
        this.description = "";
        this.html = "";
        this.text = "";
        this.applyStateConfig(state, {silent: true});
    }

    addStateChangedListener(listener) {
        if (listener == null) {
            return false;
        }
        this.stateChangeListeners.set(listener, listener);
        return true;
    }

    removeStateChangedListener(listener) {
        return this.stateChangeListeners.delete(listener);
    }

    fireStateChanged(type, oldValue, newValue) {
        let event = new ModelEvent(this, {
            oldValue: oldValue,
            newValue: newValue
        }, type);
        for (let [, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    getLabel() {
        return this.label;
    }

    setLabel(label, options = {}) {
        let normalized = normalizeHtmlSnippetLabel(label);
        if (this.label === normalized) {
            return false;
        }
        let oldValue = this.label;
        this.label = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("HTML_SNIPPET_LABEL_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getDescription() {
        return this.description;
    }

    setDescription(description, options = {}) {
        let normalized = normalizeHtmlSnippetText(description);
        if (this.description === normalized) {
            return false;
        }
        let oldValue = this.description;
        this.description = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("HTML_SNIPPET_DESCRIPTION_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getHtml() {
        return this.html;
    }

    setHtml(html, options = {}) {
        let normalized = normalizeHtmlSnippetText(html);
        if (this.html === normalized) {
            return false;
        }
        let oldValue = this.html;
        this.html = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("HTML_SNIPPET_HTML_CHANGED", oldValue, normalized);
        }
        return true;
    }

    getText() {
        let text = normalizeHtmlSnippetText(this.text);
        if (text.length > 0) {
            return text;
        }

        let htmlText = createPlainTextFromHtml(this.getHtml());
        return htmlText.length > 0 ? htmlText : this.getLabel();
    }

    getConfiguredText() {
        return this.text;
    }

    setText(text, options = {}) {
        let normalized = normalizeHtmlSnippetText(text);
        if (this.text === normalized) {
            return false;
        }
        let oldValue = this.text;
        this.text = normalized;
        if (options.silent !== true) {
            this.fireStateChanged("HTML_SNIPPET_TEXT_CHANGED", oldValue, normalized);
        }
        return true;
    }

    applyStateConfig(state = null, options = {}) {
        if (state == null || typeof state !== "object") {
            return false;
        }

        let changed = false;
        if (hasOwn(state, "label")) {
            changed = this.setLabel(state.label, options) || changed;
        }
        if (hasOwn(state, "description")) {
            changed = this.setDescription(state.description, options) || changed;
        }
        if (hasOwn(state, "html")) {
            changed = this.setHtml(state.html, options) || changed;
        }
        if (hasOwn(state, "text")) {
            changed = this.setText(state.text, options) || changed;
        }

        return changed;
    }

    getStateConfig() {
        return createHtmlSnippetStateConfig({
            label: this.getLabel(),
            description: this.getDescription(),
            html: this.getHtml(),
            text: this.getConfiguredText()
        });
    }

}
