import DraggableProgram from "./DraggableProgram";

function isDomElement(value) {
    return typeof Element !== "undefined" && value instanceof Element;
}

function isElementRendered(element) {
    if (!isDomElement(element)) {
        return false;
    }

    let style = typeof window !== "undefined" && typeof window.getComputedStyle === "function"
        ? window.getComputedStyle(element)
        : null;
    return style == null || (style.display !== "none" && style.visibility !== "hidden");
}

function resolvePositiveRect(element) {
    if (!isDomElement(element)) {
        return null;
    }

    let rect = element.getBoundingClientRect();
    if (rect == null || !Number.isFinite(rect.width) || !Number.isFinite(rect.height)) {
        return null;
    }
    if (rect.width <= 0 || rect.height <= 0) {
        return null;
    }
    return rect;
}

function rectContainsPoint(rect, x, y) {
    return rect != null
        && Number.isFinite(x)
        && Number.isFinite(y)
        && x >= rect.left
        && x <= rect.right
        && y >= rect.top
        && y <= rect.bottom;
}

export default class SlotDraggableProgram extends DraggableProgram {

    constructor() {
        super("slot-root");
    }

    dragCondition(draggableHtmlElement, draggableComponent) {
        return true;
    }

    resolveVisibleDragImageElement(rootElement, dragEvent = null) {
        if (!isDomElement(rootElement)) {
            return null;
        }

        let rootRect = resolvePositiveRect(rootElement);
        let children = Array.from(rootElement.children);
        for (let i = 0; i < children.length; i++) {
            let child = children[i];
            if (!isElementRendered(child)) {
                continue;
            }

            let childRect = resolvePositiveRect(child);
            if (childRect == null) {
                continue;
            }

            if (rootRect == null
                || childRect.width > rootRect.width
                || childRect.height > rootRect.height) {
                if (dragEvent == null || rectContainsPoint(childRect, dragEvent.clientX, dragEvent.clientY)) {
                    return child;
                }
            }
        }

        return rootElement;
    }

    dragImage(draggableComponent, format, setDragImageCallable, dragEvent) {
        if (typeof setDragImageCallable !== "function"
            || draggableComponent == null
            || typeof draggableComponent.getHtml !== "function") {
            return;
        }

        let rootElement = draggableComponent.getHtml().get();
        let dragImageElement = this.resolveVisibleDragImageElement(rootElement, dragEvent);
        if (!isDomElement(dragImageElement)) {
            return;
        }

        let rect = resolvePositiveRect(dragImageElement);
        let x = 0;
        let y = 0;
        if (rect != null && dragEvent != null) {
            if (Number.isFinite(dragEvent.clientX)) {
                x = dragEvent.clientX - rect.left;
            }
            if (Number.isFinite(dragEvent.clientY)) {
                y = dragEvent.clientY - rect.top;
            }
        }
        setDragImageCallable(dragImageElement, x, y);
    }

}
