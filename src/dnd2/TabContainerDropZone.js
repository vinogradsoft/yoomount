import DropZoneProgram from "./DropZoneProgram";

export default class TabContainerDropZone extends DropZoneProgram {

    constructor(threshold = 0.3) {
        super(threshold, "horizontal");
    }

    getAcceptable() {
        return ["Tab"];
    }

    normalizeTabIndex(component, index) {
        let tabs = component != null && typeof component.getTabs === "function"
            ? component.getTabs()
            : [];
        if (!Number.isInteger(index) || tabs.length < 1) {
            return -1;
        }
        if (index < 0 || index >= tabs.length) {
            return -1;
        }
        return index;
    }

    isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        let contextId = toDropzoneComponent != null && typeof toDropzoneComponent.getTabContextId === "function"
            ? toDropzoneComponent.getTabContextId(draggableComponent)
            : draggableComponent != null && typeof draggableComponent.getId === "function"
                ? draggableComponent.getId()
                : null;
        return draggableComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && toDropzoneComponent != null
            && typeof toDropzoneComponent.getTabIndexById === "function"
            && typeof toDropzoneComponent.moveTabToIndex === "function"
            && toDropzoneComponent.getTabIndexById(contextId) !== -1;
    }

    dropCondition(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole
    ) {
        if (!this.isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return false;
        }

        let targetIndex = this.normalizeTabIndex(toDropzoneComponent, newIndex);
        if (targetIndex === -1) {
            return false;
        }

        let contextId = toDropzoneComponent.getTabContextId(draggableComponent);
        return toDropzoneComponent.getTabIndexById(contextId) !== targetIndex;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (!this.isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return false;
        }

        let targetIndex = this.normalizeTabIndex(toDropzoneComponent, newIndex);
        let contextId = toDropzoneComponent.getTabContextId(draggableComponent);
        let parent = toDropzoneComponent.getParent();
        if (parent != null && typeof parent.requestMoveContextToIndex === "function") {
            return targetIndex !== -1
                ? parent.requestMoveContextToIndex(contextId, targetIndex)
                : false;
        }
        return targetIndex !== -1
            ? toDropzoneComponent.moveTabToIndex(contextId, targetIndex)
            : false;
    }

}
