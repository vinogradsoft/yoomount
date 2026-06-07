import DropZoneProgram from "./DropZoneProgram";

const SPLIT_POSITIONS = Object.freeze({
    BEFORE: "before",
    AFTER: "after"
});

const SPLIT_ORIENTATIONS = Object.freeze({
    AUTO: "auto",
    HORIZONTAL: "horizontal",
    VERTICAL: "vertical"
});

function normalizeFixedOrientation(value) {
    if (value === SPLIT_ORIENTATIONS.VERTICAL) {
        return SPLIT_ORIENTATIONS.VERTICAL;
    }
    if (value === SPLIT_ORIENTATIONS.HORIZONTAL) {
        return SPLIT_ORIENTATIONS.HORIZONTAL;
    }
    return null;
}

function normalizeOrientation(value) {
    if (value === SPLIT_ORIENTATIONS.AUTO) {
        return SPLIT_ORIENTATIONS.AUTO;
    }
    return normalizeFixedOrientation(value) || SPLIT_ORIENTATIONS.AUTO;
}

function resolveContextId(tabContainer, draggableComponent) {
    if (tabContainer != null && typeof tabContainer.getTabContextId === "function") {
        let contextId = tabContainer.getTabContextId(draggableComponent);
        if (typeof contextId === "string" && contextId.length > 0) {
            return contextId;
        }
    }

    return draggableComponent != null && typeof draggableComponent.getId === "function"
        ? draggableComponent.getId()
        : null;
}

function resolveSourceTabbedPane(tabContainer) {
    let parent = tabContainer != null && typeof tabContainer.getParent === "function"
        ? tabContainer.getParent()
        : null;
    return parent != null
        && typeof parent.requestMoveContextToNewGroup === "function"
        && typeof parent.canMoveContextToNewGroup === "function"
        ? parent
        : null;
}

export default class TabbedPaneSplitDropZone extends DropZoneProgram {

    constructor({edgeRatio = 0.28, orientation = SPLIT_ORIENTATIONS.AUTO} = {}) {
        super(0.3, normalizeFixedOrientation(orientation) || SPLIT_ORIENTATIONS.HORIZONTAL);
        this.edgeRatio = Math.max(0.05, Math.min(0.45, Number(edgeRatio) || 0.28));
        this.orientation = normalizeOrientation(orientation);
    }

    getAcceptable() {
        return ["Tab"];
    }

    resolveSplitOrientation(toDropzoneComponent = null) {
        if (this.orientation !== SPLIT_ORIENTATIONS.AUTO) {
            return this.orientation;
        }

        let parent = toDropzoneComponent != null && typeof toDropzoneComponent.getParent === "function"
            ? toDropzoneComponent.getParent()
            : null;
        let parentOrientation = parent != null && typeof parent.getOrientation === "function"
            ? normalizeFixedOrientation(parent.getOrientation())
            : null;
        return parentOrientation || SPLIT_ORIENTATIONS.HORIZONTAL;
    }

    resolveSplitPosition(context, event, toDropzoneComponent = null) {
        let element = context != null ? context.dropzoneElement : null;
        if (!(element instanceof Element) || event == null) {
            return null;
        }

        let rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            return null;
        }

        let orientation = this.resolveSplitOrientation(toDropzoneComponent);
        if (orientation === SPLIT_ORIENTATIONS.VERTICAL) {
            let topLimit = rect.top + rect.height * this.edgeRatio;
            let bottomLimit = rect.bottom - rect.height * this.edgeRatio;
            if (event.clientY <= topLimit) {
                return SPLIT_POSITIONS.BEFORE;
            }
            if (event.clientY >= bottomLimit) {
                return SPLIT_POSITIONS.AFTER;
            }
            return null;
        }

        let leftLimit = rect.left + rect.width * this.edgeRatio;
        let rightLimit = rect.right - rect.width * this.edgeRatio;
        if (event.clientX <= leftLimit) {
            return SPLIT_POSITIONS.BEFORE;
        }
        if (event.clientX >= rightLimit) {
            return SPLIT_POSITIONS.AFTER;
        }
        return null;
    }

    canSplit(
        draggableComponent,
        fromDropzoneComponent,
        toDropzoneComponent,
        context,
        event
    ) {
        let sourceTabbedPane = resolveSourceTabbedPane(fromDropzoneComponent);
        let contextId = resolveContextId(fromDropzoneComponent, draggableComponent);
        let position = this.resolveSplitPosition(context, event, toDropzoneComponent);
        let sourceParent = sourceTabbedPane != null && typeof sourceTabbedPane.getParent === "function"
            ? sourceTabbedPane.getParent()
            : null;
        let targetParent = toDropzoneComponent != null && typeof toDropzoneComponent.getParent === "function"
            ? toDropzoneComponent.getParent()
            : null;
        return sourceTabbedPane != null
            && sourceParent != null
            && sourceParent === targetParent
            && contextId != null
            && position != null
            && typeof sourceTabbedPane.canMoveContextToNewGroup === "function"
            && sourceTabbedPane.canMoveContextToNewGroup(contextId, {
                anchorTabbedPane: toDropzoneComponent,
                position: position
            });
    }

    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        context,
        event
    ) {
        return this.canSplit(
            draggableComponent,
            fromDropzoneComponent,
            toDropzoneComponent,
            context,
            event
        );
    }

    insertGhost(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        targetIndexHtml,
        context,
        event
    ) {
        let position = this.resolveSplitPosition(context, event, toDropzoneComponent);
        let element = context != null ? context.dropzoneElement : null;
        if (!(element instanceof Element) || position == null) {
            return false;
        }

        element.setAttribute("data-ym-dnd-split-position", position);
        element.setAttribute("data-ym-dnd-split-orientation", this.resolveSplitOrientation(toDropzoneComponent));
        return true;
    }

    removeGhostFeedback(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        context
    ) {
        let element = context != null ? context.dropzoneElement : null;
        if (!(element instanceof Element)) {
            return false;
        }

        element.removeAttribute("data-ym-dnd-split-position");
        element.removeAttribute("data-ym-dnd-split-orientation");
        return true;
    }

    drop(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        context,
        event
    ) {
        if (!this.canSplit(
            draggableComponent,
            fromDropzoneComponent,
            toDropzoneComponent,
            context,
            event
        )) {
            return false;
        }

        let contextId = resolveContextId(fromDropzoneComponent, draggableComponent);
        let position = this.resolveSplitPosition(context, event, toDropzoneComponent);
        let sourceTabbedPane = resolveSourceTabbedPane(fromDropzoneComponent);
        if (sourceTabbedPane == null || typeof sourceTabbedPane.requestMoveContextToNewGroup !== "function") {
            return false;
        }

        return sourceTabbedPane.requestMoveContextToNewGroup(contextId, {
            anchorTabbedPane: toDropzoneComponent,
            position: position,
            select: true
        });
    }

}
