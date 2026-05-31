import ModelEvent from "./event/ModelEvent";

function hasOwn(object, key) {
    return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function cloneConfigValue(value) {
    if (Array.isArray(value)) {
        return value.map((item) => cloneConfigValue(item));
    }

    if (value != null && typeof value === "object") {
        let result = {};
        for (let key of Object.getOwnPropertyNames(value)) {
            result[key] = cloneConfigValue(value[key]);
        }
        return result;
    }

    return value;
}

export function normalizeHtmlSurfaceNodeId(value) {
    return typeof value === "string" && value.length > 0
        ? value
        : null;
}

export function normalizeHtmlSurfaceText(value) {
    return typeof value === "string"
        ? value
        : null;
}

export function normalizeHtmlSurfaceAllowScripts(value) {
    return value === true;
}

export function normalizeHtmlSurfaceAttributeName(value) {
    if (typeof value !== "string" || value.length < 1) {
        return null;
    }

    let normalized = value.trim();
    if (normalized.length < 1 || normalized === "data-ym-node-id") {
        return null;
    }

    return /^[^\s"'<>/=]+$/.test(normalized)
        ? normalized
        : null;
}

export function normalizeHtmlSurfaceAttributePatch(patch = null) {
    if (patch == null || typeof patch !== "object" || Array.isArray(patch)) {
        return null;
    }

    let set = {};
    let remove = [];
    let removeMap = new Set();

    if (patch.set != null && typeof patch.set === "object" && !Array.isArray(patch.set)) {
        for (let key of Object.getOwnPropertyNames(patch.set)) {
            let name = normalizeHtmlSurfaceAttributeName(key);
            if (name == null) {
                continue;
            }
            let value = patch.set[key];
            if (value == null) {
                if (!removeMap.has(name)) {
                    remove.push(name);
                    removeMap.add(name);
                }
                continue;
            }
            set[name] = String(value);
        }
    }

    if (Array.isArray(patch.remove)) {
        for (let i = 0; i < patch.remove.length; i++) {
            let name = normalizeHtmlSurfaceAttributeName(patch.remove[i]);
            if (name != null && !removeMap.has(name)) {
                remove.push(name);
                removeMap.add(name);
            }
        }
    }

    let setNames = Object.getOwnPropertyNames(set);
    if (setNames.length < 1 && remove.length < 1) {
        return null;
    }

    return {
        set: set,
        remove: remove
    };
}

function createHtmlDocumentFromText(documentHtml = "") {
    let html = normalizeHtmlSurfaceText(documentHtml);
    if (html == null) {
        return null;
    }

    if (typeof DOMParser === "function") {
        return new DOMParser().parseFromString(html, "text/html");
    }

    if (typeof document !== "undefined" && document.implementation != null
        && typeof document.implementation.createHTMLDocument === "function") {
        let documentRef = document.implementation.createHTMLDocument("");
        documentRef.body.innerHTML = html;
        return documentRef;
    }

    return null;
}

function isFullHtmlDocumentText(documentHtml = "") {
    return /<!doctype|<html[\s>]|<head[\s>]|<body[\s>]/i.test(documentHtml);
}

function serializeHtmlDocument(documentRef = null) {
    if (documentRef == null || documentRef.documentElement == null) {
        return null;
    }

    let doctype = "";
    if (documentRef.doctype != null) {
        doctype = "<!doctype " + documentRef.doctype.name + ">\n";
    }
    return doctype + documentRef.documentElement.outerHTML;
}

function createHtmlSurfaceMutationContext(documentHtml = "") {
    let html = normalizeHtmlSurfaceText(documentHtml);
    if (html == null) {
        return null;
    }

    if (isFullHtmlDocumentText(html)) {
        let documentRef = createHtmlDocumentFromText(html);
        return documentRef != null
            ? {
                root: documentRef,
                serialize: () => serializeHtmlDocument(documentRef)
            }
            : null;
    }

    if (typeof document !== "undefined" && typeof document.createElement === "function") {
        let template = document.createElement("template");
        template.innerHTML = html;
        return {
            root: template.content,
            serialize: () => template.innerHTML
        };
    }

    let documentRef = createHtmlDocumentFromText(html);
    return documentRef != null
        ? {
            root: documentRef,
            serialize: () => documentRef.body != null ? documentRef.body.innerHTML : serializeHtmlDocument(documentRef)
        }
        : null;
}

function findHtmlSurfaceNodeElement(documentRef = null, nodeId = null) {
    if (documentRef == null || typeof documentRef.querySelectorAll !== "function") {
        return null;
    }

    let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
    if (normalizedNodeId == null) {
        return null;
    }

    let candidates = documentRef.querySelectorAll("[data-ym-node-id]");
    for (let i = 0; i < candidates.length; i++) {
        if (candidates[i].getAttribute("data-ym-node-id") === normalizedNodeId) {
            return candidates[i];
        }
    }
    return null;
}

function patchHtmlSurfaceNodeAttributes(documentHtml = "", nodeId = null, patch = null) {
    let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
    let normalizedPatch = normalizeHtmlSurfaceAttributePatch(patch);
    let context = createHtmlSurfaceMutationContext(documentHtml);
    let element = context != null
        ? findHtmlSurfaceNodeElement(context.root, normalizedNodeId)
        : null;
    if (element == null || normalizedPatch == null) {
        return null;
    }

    let changed = false;
    let setNames = new Set(Object.getOwnPropertyNames(normalizedPatch.set));
    for (let i = 0; i < normalizedPatch.remove.length; i++) {
        let name = normalizedPatch.remove[i];
        if (!setNames.has(name) && element.hasAttribute(name)) {
            element.removeAttribute(name);
            changed = true;
        }
    }

    for (let name of setNames) {
        let value = normalizedPatch.set[name];
        if (element.getAttribute(name) !== value) {
            element.setAttribute(name, value);
            changed = true;
        }
    }

    if (!changed) {
        return null;
    }

    let nextHtml = context.serialize();
    return typeof nextHtml === "string"
        ? {
            documentHtml: nextHtml,
            patch: normalizedPatch
        }
        : null;
}

function normalizeHtmlSurfaceElementText(element = null) {
    if (element == null || typeof element.textContent !== "string") {
        return "";
    }
    return element.textContent.replace(/\s+/g, " ").trim();
}

function createHtmlSurfaceElementAttributes(element = null) {
    if (element == null || element.attributes == null) {
        return {};
    }

    let attributes = {};
    for (let i = 0; i < element.attributes.length; i++) {
        let attribute = element.attributes[i];
        if (attribute != null && typeof attribute.name === "string") {
            attributes[attribute.name] = attribute.value;
        }
    }
    return attributes;
}

function createHtmlSurfaceNodePath(element = null) {
    let path = [];
    let node = element;
    while (node != null && node.nodeType === 1) {
        if (typeof node.getAttribute === "function") {
            let nodeId = normalizeHtmlSurfaceNodeId(node.getAttribute("data-ym-node-id"));
            if (nodeId != null) {
                path.unshift(nodeId);
            }
        }
        node = node.parentElement;
    }
    return path;
}

export function createHtmlSurfaceNodeDescriptor(documentHtml = "", nodeId = null) {
    let documentRef = createHtmlDocumentFromText(documentHtml);
    let element = findHtmlSurfaceNodeElement(documentRef, nodeId);
    if (element == null) {
        return null;
    }

    let path = createHtmlSurfaceNodePath(element);
    let descriptorNodeId = normalizeHtmlSurfaceNodeId(element.getAttribute("data-ym-node-id"));
    return {
        nodeId: descriptorNodeId,
        tagName: typeof element.tagName === "string" ? element.tagName.toLowerCase() : null,
        attributes: createHtmlSurfaceElementAttributes(element),
        textContent: normalizeHtmlSurfaceElementText(element),
        parentNodeId: path.length > 1 ? path[path.length - 2] : null,
        path: path
    };
}

export function createHtmlSurfaceStateConfig(model = null) {
    if (model == null || typeof model !== "object") {
        return null;
    }

    let result = {};
    let documentHtml = typeof model.getDocumentHtml === "function"
        ? model.getDocumentHtml()
        : normalizeHtmlSurfaceText(model.documentHtml);
    if (documentHtml != null && documentHtml.length > 0) {
        result.documentHtml = documentHtml;
    }

    let selectedNodeId = typeof model.getSelectedNodeId === "function"
        ? model.getSelectedNodeId()
        : normalizeHtmlSurfaceNodeId(model.selectedNodeId);
    if (selectedNodeId != null) {
        result.selectedNodeId = selectedNodeId;
    }

    let viewportId = typeof model.getViewportId === "function"
        ? model.getViewportId()
        : normalizeHtmlSurfaceNodeId(model.viewportId);
    if (viewportId != null) {
        result.viewportId = viewportId;
    }

    let resourceUri = typeof model.getResourceUri === "function"
        ? model.getResourceUri()
        : normalizeHtmlSurfaceText(model.resourceUri);
    if (resourceUri != null && resourceUri.length > 0) {
        result.resourceUri = resourceUri;
    }

    let allowScripts = typeof model.allowsScripts === "function"
        ? model.allowsScripts()
        : normalizeHtmlSurfaceAllowScripts(model.allowScripts);
    if (allowScripts === true) {
        result.allowScripts = true;
    }

    return Object.keys(result).length > 0 ? result : null;
}

export default class HtmlSurfaceModel {

    constructor(state = {}) {
        this.stateChangeListeners = new Map();
        this.documentHtml = "";
        this.selectedNodeId = null;
        this.viewportId = null;
        this.resourceUri = null;
        this.allowScripts = false;
        this.applyState(state, {silent: true});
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

    fireStateChanged(data, type) {
        let event = new ModelEvent(this, data, type);
        for (let [key, listener] of this.stateChangeListeners) {
            if (listener != null && typeof listener.stateChanged === "function") {
                listener.stateChanged(event);
            }
        }
    }

    setDocumentHtml(documentHtml = "", {silent = false} = {}) {
        let normalized = normalizeHtmlSurfaceText(documentHtml);
        if (normalized == null) {
            return false;
        }
        if (this.documentHtml === normalized) {
            return false;
        }

        let oldValue = this.documentHtml;
        this.documentHtml = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldDocumentHtml: oldValue,
                documentHtml: normalized
            }, "DOCUMENT_HTML_CHANGED");
        }
        return true;
    }

    getDocumentHtml() {
        return this.documentHtml;
    }

    setViewportId(viewportId = null, {silent = false} = {}) {
        let normalized = normalizeHtmlSurfaceNodeId(viewportId);
        if (this.viewportId === normalized) {
            return false;
        }

        let oldValue = this.viewportId;
        this.viewportId = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldViewportId: oldValue,
                viewportId: normalized
            }, "VIEWPORT_ID_CHANGED");
        }
        return true;
    }

    getViewportId() {
        return this.viewportId;
    }

    setResourceUri(resourceUri = null, {silent = false} = {}) {
        let normalized = normalizeHtmlSurfaceText(resourceUri);
        if (normalized != null && normalized.length === 0) {
            normalized = null;
        }
        if (this.resourceUri === normalized) {
            return false;
        }

        let oldValue = this.resourceUri;
        this.resourceUri = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldResourceUri: oldValue,
                resourceUri: normalized
            }, "RESOURCE_URI_CHANGED");
        }
        return true;
    }

    getResourceUri() {
        return this.resourceUri;
    }

    setAllowScripts(allowScripts = false, {silent = false} = {}) {
        let normalized = normalizeHtmlSurfaceAllowScripts(allowScripts);
        if (this.allowScripts === normalized) {
            return false;
        }

        let oldValue = this.allowScripts;
        this.allowScripts = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldAllowScripts: oldValue,
                allowScripts: normalized
            }, "ALLOW_SCRIPTS_CHANGED");
        }
        return true;
    }

    allowsScripts() {
        return this.allowScripts === true;
    }

    selectNodeById(nodeId, {silent = false} = {}) {
        let normalized = normalizeHtmlSurfaceNodeId(nodeId);
        if (normalized == null || this.selectedNodeId === normalized) {
            return false;
        }

        let oldValue = this.selectedNodeId;
        this.selectedNodeId = normalized;
        if (silent !== true) {
            this.fireStateChanged({
                oldSelectedNodeId: oldValue,
                selectedNodeId: normalized
            }, "NODE_SELECTED");
        }
        return true;
    }

    clearSelection({silent = false} = {}) {
        if (this.selectedNodeId == null) {
            return false;
        }

        let oldValue = this.selectedNodeId;
        this.selectedNodeId = null;
        if (silent !== true) {
            this.fireStateChanged({
                oldSelectedNodeId: oldValue,
                selectedNodeId: null
            }, "SELECTION_CLEARED");
        }
        return true;
    }

    getSelectedNodeId() {
        return this.selectedNodeId;
    }

    patchNodeAttributes(nodeId, patch = null, {silent = false} = {}) {
        let normalizedNodeId = normalizeHtmlSurfaceNodeId(nodeId);
        let result = patchHtmlSurfaceNodeAttributes(this.documentHtml, normalizedNodeId, patch);
        if (result == null) {
            return false;
        }

        let oldValue = this.documentHtml;
        this.documentHtml = result.documentHtml;
        if (silent !== true) {
            this.fireStateChanged({
                oldDocumentHtml: oldValue,
                documentHtml: result.documentHtml,
                nodeId: normalizedNodeId,
                patch: cloneConfigValue(result.patch)
            }, "NODE_ATTRIBUTES_PATCHED");
        }
        return true;
    }

    applyState(state = null, {silent = false} = {}) {
        if (state == null || typeof state !== "object" || Array.isArray(state)) {
            return false;
        }

        let changed = false;
        if (hasOwn(state, "documentHtml")) {
            changed = this.setDocumentHtml(state.documentHtml, {silent: true}) || changed;
        }
        if (hasOwn(state, "viewportId")) {
            changed = this.setViewportId(state.viewportId, {silent: true}) || changed;
        }
        if (hasOwn(state, "resourceUri")) {
            changed = this.setResourceUri(state.resourceUri, {silent: true}) || changed;
        }
        if (hasOwn(state, "allowScripts")) {
            changed = this.setAllowScripts(state.allowScripts, {silent: true}) || changed;
        }
        if (hasOwn(state, "selectedNodeId")) {
            let selectedNodeId = normalizeHtmlSurfaceNodeId(state.selectedNodeId);
            if (selectedNodeId != null) {
                changed = this.selectNodeById(selectedNodeId, {silent: true}) || changed;
            } else {
                changed = this.clearSelection({silent: true}) || changed;
            }
        }

        if (changed && silent !== true) {
            this.fireStateChanged({
                state: cloneConfigValue(createHtmlSurfaceStateConfig(this) || {})
            }, "STATE_CHANGED");
        }
        return changed;
    }
}
