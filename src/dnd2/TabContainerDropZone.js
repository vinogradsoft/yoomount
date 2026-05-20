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
        return draggableComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && toDropzoneComponent != null
            && typeof draggableComponent.getId === "function"
            && typeof toDropzoneComponent.getTabIndexById === "function"
            && typeof toDropzoneComponent.moveTabToIndex === "function"
            && toDropzoneComponent.getTabIndexById(draggableComponent.getId()) !== -1;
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

        return toDropzoneComponent.getTabIndexById(draggableComponent.getId()) !== targetIndex;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (!this.isSameContainerTabReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return false;
        }

        let targetIndex = this.normalizeTabIndex(toDropzoneComponent, newIndex);
        return targetIndex !== -1
            ? toDropzoneComponent.moveTabToIndex(draggableComponent.getId(), targetIndex)
            : false;
    }

}
