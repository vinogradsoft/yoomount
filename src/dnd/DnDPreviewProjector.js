const ATTR = Object.freeze({
    PREVIEW: "data-ym-dnd-preview"
});

function addClassNames(element, className) {
    if (!(element instanceof Element) || typeof className !== "string" || className.length < 1) {
        return;
    }

    let parts = className.split(/\s+/).filter(Boolean);
    for (let i = 0; i < parts.length; i++) {
        element.classList.add(parts[i]);
    }
}

function clearInteractiveAttributes(element) {
    if (!(element instanceof Element)) {
        return;
    }

    let nodes = [element].concat(Array.from(element.querySelectorAll("*")));
    for (let i = 0; i < nodes.length; i++) {
        let node = nodes[i];
        if (!(node instanceof Element)) {
            continue;
        }

        node.removeAttribute("id");
        node.removeAttribute("draggable");

        let attrs = Array.from(node.attributes);
        for (let j = 0; j < attrs.length; j++) {
            let attrName = attrs[j].name;
            if (attrName.startsWith("data-ym-dnd-")) {
                node.removeAttribute(attrName);
            }
        }
    }
}

function getFirstRegisteredElement(map, id) {
    if (!(map instanceof Map)) {
        return null;
    }

    let items = map.get(id);
    if (!(items instanceof Set)) {
        return null;
    }

    for (let element of items) {
        return element;
    }

    return null;
}

function resolveTargetEntryById(targetEntries, targetId) {
    if (!Array.isArray(targetEntries) || typeof targetId !== "string" || targetId.length < 1) {
        return null;
    }

    for (let i = 0; i < targetEntries.length; i++) {
        let entry = targetEntries[i];
        if (entry != null && entry.id === targetId) {
            return entry;
        }
    }

    return null;
}

function resolveTargetEntryBySelector(targetSelector) {
    if (typeof document === "undefined"
        || typeof targetSelector !== "string"
        || targetSelector.trim().length < 1) {
        return null;
    }

    let element = document.querySelector(targetSelector.trim());
    if (!(element instanceof Element)) {
        return null;
    }

    return {
        id: null,
        element
    };
}

function resolveTargetEntry(targetEntries, targetId, targetSelector = null) {
    return resolveTargetEntryBySelector(targetSelector)
        || resolveTargetEntryById(targetEntries, targetId);
}

function resolvePreviewAnchor(entry, preview) {
    if (entry == null || !(entry.element instanceof Element)) {
        return null;
    }

    let element = entry.element;
    let anchorRole = preview != null && typeof preview.anchorClosestRole === "string"
        ? preview.anchorClosestRole
        : null;
    if (anchorRole == null) {
        return element;
    }

    return element.closest("[data-ym-role=\"" + anchorRole + "\"]") || element;
}

function createPlaceholderElement(sourceElement, targetEntry, preview) {
    let placeholder = document.createElement("div");
    addClassNames(placeholder, preview.className || "");
    placeholder.setAttribute(ATTR.PREVIEW, "true");
    placeholder.setAttribute("aria-hidden", "true");
    if (typeof preview.text === "string" && preview.text.length > 0) {
        placeholder.textContent = preview.text;
    }

    let width = 0;
    let height = 0;

    if (sourceElement instanceof Element) {
        width = sourceElement.offsetWidth || sourceElement.getBoundingClientRect().width || 0;
        height = sourceElement.offsetHeight || sourceElement.getBoundingClientRect().height || 0;
    }

    if ((width <= 0 || height <= 0) && targetEntry != null && targetEntry.element instanceof Element) {
        let rect = targetEntry.element.getBoundingClientRect();
        width = width > 0 ? width : rect.width;
        height = height > 0 ? height : rect.height;
    }

    if (width > 0) {
        placeholder.style.width = Math.round(width) + "px";
    }
    if (height > 0) {
        placeholder.style.height = Math.round(height) + "px";
    }

    return placeholder;
}

function createHtmlFragment(preview) {
    if (typeof preview.html !== "string" || preview.html.trim().length < 1) {
        return null;
    }

    let template = document.createElement("template");
    template.innerHTML = preview.html.trim();
    let element = template.content.firstElementChild;
    if (!(element instanceof Element)) {
        return null;
    }

    let fragment = element.cloneNode(true);
    clearInteractiveAttributes(fragment);
    fragment.setAttribute(ATTR.PREVIEW, "true");
    fragment.setAttribute("aria-hidden", "true");
    addClassNames(fragment, preview.className || "");
    return fragment;
}

function createInlineClone(sourceElement, preview) {
    if (!(sourceElement instanceof Element)) {
        return null;
    }

    let clone = sourceElement.cloneNode(true);
    clearInteractiveAttributes(clone);
    clone.setAttribute(ATTR.PREVIEW, "true");
    clone.setAttribute("aria-hidden", "true");
    addClassNames(clone, preview.className || "");
    return clone;
}

function resolvePreviewItems(preview, session, activeEntry) {
    let items = preview != null && preview.mode === "composite" && Array.isArray(preview.items)
        ? preview.items
        : [preview];

    return items
        .filter((item) => item != null && typeof item === "object")
        .map((item) => Object.assign({}, item, {
            sourceId: typeof item.sourceId === "string" ? item.sourceId : session.sourceId,
            targetId: typeof item.targetId === "string" ? item.targetId : activeEntry.id,
            targetSelector: typeof item.targetSelector === "string" ? item.targetSelector : null
        }));
}

function createPreviewElement(item, sourceElement, targetEntry) {
    if (item.mode === "placeholder") {
        return createPlaceholderElement(sourceElement, targetEntry, item);
    }

    if (item.mode === "html-fragment") {
        return createHtmlFragment(item);
    }

    return createInlineClone(sourceElement, item);
}

function insertPreviewElement(previewElement, targetEntry, preview) {
    if (!(previewElement instanceof Element) || targetEntry == null) {
        return false;
    }

    let anchor = resolvePreviewAnchor(targetEntry, preview);
    if (!(anchor instanceof Element)) {
        return false;
    }

    let placement = typeof preview.insert === "string" ? preview.insert : "before-target";
    if (placement === "append-to-target") {
        anchor.appendChild(previewElement);
        return true;
    }

    if (placement === "prepend-to-target") {
        anchor.insertBefore(previewElement, anchor.firstChild);
        return true;
    }

    if (placement === "after-target") {
        anchor.parentNode.insertBefore(previewElement, anchor.nextSibling);
        return true;
    }

    if (anchor.parentNode == null) {
        return false;
    }

    anchor.parentNode.insertBefore(previewElement, anchor);
    return true;
}

function scrollPreviewIntoView(previewElement, targetEntry, preview) {
    if (!(previewElement instanceof Element) || preview == null || typeof preview !== "object") {
        return;
    }

    let mode = typeof preview.scrollIntoView === "string" ? preview.scrollIntoView : null;
    if (mode == null) {
        return;
    }
    let axis = preview.scrollAxis === "vertical" ? "vertical" : "horizontal";

    let anchor = resolvePreviewAnchor(targetEntry, preview);
    if (!(anchor instanceof HTMLElement)) {
        return;
    }

    if (mode === "end") {
        if (axis === "vertical") {
            anchor.scrollTop = anchor.scrollHeight;
        } else {
            anchor.scrollLeft = anchor.scrollWidth;
        }
        return;
    }

    if (mode === "start") {
        if (axis === "vertical") {
            anchor.scrollTop = 0;
        } else {
            anchor.scrollLeft = 0;
        }
        return;
    }

    if (mode === "nearest" && typeof previewElement.scrollIntoView === "function") {
        previewElement.scrollIntoView({
            block: "nearest",
            inline: "nearest"
        });
    }
}

export default class DnDPreviewProjector {

    constructor() {
        this.previewKey = null;
        this.previewElements = [];
        this.hiddenSourceStates = [];
    }

    render({session = null, activeEntry = null, sourceElements = null, targetEntries = []} = {}) {
        let decision = activeEntry != null ? activeEntry.decision : null;
        let preview = decision != null && decision.meta != null && typeof decision.meta.preview === "object"
            ? decision.meta.preview
            : null;

        if (session == null || decision == null || decision.accepted !== true || preview == null) {
            this.clear();
            return;
        }

        let previewKey = JSON.stringify({
            sourceId: session.sourceId,
            targetId: activeEntry.id,
            preview: preview
        });

        if (this.previewKey === previewKey
            && this.previewElements.length > 0
            && this.previewElements.every((element) => element instanceof Element && element.isConnected)) {
            return;
        }

        this.clear();

        let items = resolvePreviewItems(preview, session, activeEntry);
        let createdElements = [];
        let hiddenSources = new Map();

        for (let i = 0; i < items.length; i++) {
            let item = items[i];
            let targetEntry = resolveTargetEntry(targetEntries, item.targetId, item.targetSelector);
            if (targetEntry == null) {
                continue;
            }

            let sourceElement = getFirstRegisteredElement(sourceElements, item.sourceId);
            let previewElement = createPreviewElement(item, sourceElement, targetEntry);
            if (!(previewElement instanceof Element)) {
                continue;
            }

            if (!insertPreviewElement(previewElement, targetEntry, item)) {
                continue;
            }

            scrollPreviewIntoView(previewElement, targetEntry, item);

            if (item.hideSourceInFlow === true && sourceElement instanceof Element && !hiddenSources.has(sourceElement)) {
                hiddenSources.set(sourceElement, {
                    element: sourceElement,
                    display: sourceElement.style.display
                });
                sourceElement.style.display = "none";
            }

            createdElements.push(previewElement);
        }

        if (createdElements.length < 1) {
            return;
        }

        this.previewKey = previewKey;
        this.previewElements = createdElements;
        this.hiddenSourceStates = Array.from(hiddenSources.values());
    }

    clear() {
        for (let i = 0; i < this.previewElements.length; i++) {
            let element = this.previewElements[i];
            if (element instanceof Element && element.parentNode != null) {
                element.parentNode.removeChild(element);
            }
        }

        this.previewElements = [];
        this.previewKey = null;

        for (let i = 0; i < this.hiddenSourceStates.length; i++) {
            let item = this.hiddenSourceStates[i];
            if (item == null || !(item.element instanceof Element)) {
                continue;
            }

            if (typeof item.display === "string" && item.display.length > 0) {
                item.element.style.display = item.display;
            } else {
                item.element.style.removeProperty("display");
            }
        }

        this.hiddenSourceStates = [];
    }

}
