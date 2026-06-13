import DropZoneProgram from "./DropZoneProgram";

export default class HorizontalDndStripDropZone extends DropZoneProgram {

    constructor(threshold = 0.3) {
        super(threshold, "horizontal");
    }

    getAcceptable() {
        return ["HorizontalDndItem"];
    }

    normalizeItemIndex(component, index) {
        let items = component != null && typeof component.getItems === "function"
            ? component.getItems()
            : [];
        if (!Number.isInteger(index) || items.length < 1) {
            return -1;
        }
        if (index < 0 || index >= items.length) {
            return -1;
        }
        return index;
    }

    normalizeInsertionIndex(component, index) {
        let items = component != null && typeof component.getItems === "function"
            ? component.getItems()
            : [];
        if (!Number.isInteger(index)) {
            return -1;
        }
        if (index < 0 || index > items.length) {
            return -1;
        }
        return index;
    }

    isSameStripItemReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        return draggableComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && toDropzoneComponent != null
            && typeof draggableComponent.getId === "function"
            && typeof toDropzoneComponent.getItemIndexById === "function"
            && typeof toDropzoneComponent.moveItemToIndex === "function"
            && toDropzoneComponent.getItemIndexById(draggableComponent.getId()) !== -1;
    }

    isStripItemTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        return draggableComponent != null
            && fromDropzoneComponent !== toDropzoneComponent
            && toDropzoneComponent != null
            && typeof draggableComponent.getId === "function"
            && typeof toDropzoneComponent.getItemIndexById === "function"
            && typeof toDropzoneComponent.insertItem === "function"
            && toDropzoneComponent.getItemIndexById(draggableComponent.getId()) === -1;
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
        if (this.isSameStripItemReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeItemIndex(toDropzoneComponent, newIndex);
            if (targetIndex === -1) {
                return false;
            }

            return toDropzoneComponent.getItemIndexById(draggableComponent.getId()) !== targetIndex;
        }

        if (this.isStripItemTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return this.normalizeInsertionIndex(toDropzoneComponent, newIndex) !== -1;
        }

        return false;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (this.isSameStripItemReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeItemIndex(toDropzoneComponent, newIndex);
            return targetIndex !== -1
                ? toDropzoneComponent.moveItemToIndex(draggableComponent.getId(), targetIndex)
                : false;
        }

        if (this.isStripItemTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeInsertionIndex(toDropzoneComponent, newIndex);
            if (targetIndex === -1) {
                return false;
            }

            toDropzoneComponent.insertItem(draggableComponent, targetIndex);
            toDropzoneComponent.transform(toDropzoneComponent);
            return toDropzoneComponent.getItemIndexById(draggableComponent.getId()) === targetIndex;
        }

        return false;
    }

}
