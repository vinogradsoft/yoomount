import DropZoneProgram from "./DropZoneProgram";

const SPLIT_POSITIONS = Object.freeze({
    BEFORE: "before",
    AFTER: "after"
});

const SPLIT_ORIENTATIONS = Object.freeze({
    AUTO: "auto",
    EDGE: "edge",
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
    if (value === SPLIT_ORIENTATIONS.EDGE) {
        return SPLIT_ORIENTATIONS.EDGE;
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

    constructor({edgeRatio = 0.28, orientation = SPLIT_ORIENTATIONS.EDGE} = {}) {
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

    resolveDirectionalSplitIntent(rect, event, orientation) {
        if (orientation === SPLIT_ORIENTATIONS.VERTICAL) {
            let topLimit = rect.top + rect.height * this.edgeRatio;
            let bottomLimit = rect.bottom - rect.height * this.edgeRatio;
            if (event.clientY <= topLimit) {
                return {
                    orientation: SPLIT_ORIENTATIONS.VERTICAL,
                    position: SPLIT_POSITIONS.BEFORE
                };
            }
            if (event.clientY >= bottomLimit) {
                return {
                    orientation: SPLIT_ORIENTATIONS.VERTICAL,
                    position: SPLIT_POSITIONS.AFTER
                };
            }
            return null;
        }

        let leftLimit = rect.left + rect.width * this.edgeRatio;
        let rightLimit = rect.right - rect.width * this.edgeRatio;
        if (event.clientX <= leftLimit) {
            return {
                orientation: SPLIT_ORIENTATIONS.HORIZONTAL,
                position: SPLIT_POSITIONS.BEFORE
            };
        }
        if (event.clientX >= rightLimit) {
            return {
                orientation: SPLIT_ORIENTATIONS.HORIZONTAL,
                position: SPLIT_POSITIONS.AFTER
            };
        }
        return null;
    }

    resolveEdgeSplitIntent(rect, event) {
        let horizontalLimit = rect.width * this.edgeRatio;
        let verticalLimit = rect.height * this.edgeRatio;
        let candidates = [];
        let leftDistance = event.clientX - rect.left;
        let rightDistance = rect.right - event.clientX;
        let topDistance = event.clientY - rect.top;
        let bottomDistance = rect.bottom - event.clientY;

        if (leftDistance >= 0 && leftDistance <= horizontalLimit) {
            candidates.push({
                orientation: SPLIT_ORIENTATIONS.HORIZONTAL,
                position: SPLIT_POSITIONS.BEFORE,
                score: leftDistance / horizontalLimit
            });
        }
        if (rightDistance >= 0 && rightDistance <= horizontalLimit) {
            candidates.push({
                orientation: SPLIT_ORIENTATIONS.HORIZONTAL,
                position: SPLIT_POSITIONS.AFTER,
                score: rightDistance / horizontalLimit
            });
        }
        if (topDistance >= 0 && topDistance <= verticalLimit) {
            candidates.push({
                orientation: SPLIT_ORIENTATIONS.VERTICAL,
                position: SPLIT_POSITIONS.BEFORE,
                score: topDistance / verticalLimit
            });
        }
        if (bottomDistance >= 0 && bottomDistance <= verticalLimit) {
            candidates.push({
                orientation: SPLIT_ORIENTATIONS.VERTICAL,
                position: SPLIT_POSITIONS.AFTER,
                score: bottomDistance / verticalLimit
            });
        }
        if (candidates.length < 1) {
            return null;
        }

        candidates.sort((left, right) => {
            if (left.score !== right.score) {
                return left.score - right.score;
            }
            if (left.orientation === right.orientation) {
                return 0;
            }
            return left.orientation === SPLIT_ORIENTATIONS.HORIZONTAL ? -1 : 1;
        });
        return {
            orientation: candidates[0].orientation,
            position: candidates[0].position
        };
    }

    resolveSplitIntent(context, event, toDropzoneComponent = null) {
        let element = context != null ? context.dropzoneElement : null;
        if (!(element instanceof Element) || event == null) {
            return null;
        }

        let rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
            return null;
        }

        if (this.orientation === SPLIT_ORIENTATIONS.EDGE) {
            return this.resolveEdgeSplitIntent(rect, event);
        }

        return this.resolveDirectionalSplitIntent(
            rect,
            event,
            this.resolveSplitOrientation(toDropzoneComponent)
        );
    }

    resolveSplitPosition(context, event, toDropzoneComponent = null) {
        let intent = this.resolveSplitIntent(context, event, toDropzoneComponent);
        return intent != null ? intent.position : null;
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
        let intent = this.resolveSplitIntent(context, event, toDropzoneComponent);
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
            && intent != null
            && typeof sourceTabbedPane.canMoveContextToNewGroup === "function"
            && sourceTabbedPane.canMoveContextToNewGroup(contextId, {
                anchorTabbedPane: toDropzoneComponent,
                orientation: intent.orientation,
                position: intent.position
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
        let intent = this.resolveSplitIntent(context, event, toDropzoneComponent);
        let element = context != null ? context.dropzoneElement : null;
        if (!(element instanceof Element) || intent == null) {
            return false;
        }

        element.setAttribute("data-ym-dnd-split-position", intent.position);
        element.setAttribute("data-ym-dnd-split-orientation", intent.orientation);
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
        let intent = this.resolveSplitIntent(context, event, toDropzoneComponent);
        let sourceTabbedPane = resolveSourceTabbedPane(fromDropzoneComponent);
        if (sourceTabbedPane == null
            || intent == null
            || typeof sourceTabbedPane.requestMoveContextToNewGroup !== "function") {
            return false;
        }

        return sourceTabbedPane.requestMoveContextToNewGroup(contextId, {
            anchorTabbedPane: toDropzoneComponent,
            orientation: intent.orientation,
            position: intent.position,
            select: true
        });
    }

}
