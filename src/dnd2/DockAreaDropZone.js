import DropZoneProgram from "./DropZoneProgram";

function isDockArea(component) {
    return component != null
        && typeof component.getName === "function"
        && component.getName() === "DockArea"
        && typeof component.getItems === "function"
        && typeof component.getItemIndexById === "function";
}

export default class DockAreaDropZone extends DropZoneProgram {

    constructor(threshold = 0.3) {
        super(threshold, "horizontal");
    }

    getAcceptable() {
        return ["Instruments", "Palettes"];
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

    isSameDockItemReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        return draggableComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && isDockArea(toDropzoneComponent)
            && typeof draggableComponent.getId === "function"
            && typeof toDropzoneComponent.getItemIndexById === "function"
            && typeof toDropzoneComponent.moveItemToIndex === "function"
            && toDropzoneComponent.getItemIndexById(draggableComponent.getId()) !== -1;
    }

    isDockItemTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        return draggableComponent != null
            && isDockArea(fromDropzoneComponent)
            && isDockArea(toDropzoneComponent)
            && fromDropzoneComponent !== toDropzoneComponent
            && typeof draggableComponent.getId === "function"
            && typeof fromDropzoneComponent.transferItemToDockArea === "function"
            && typeof toDropzoneComponent.getItemIndexById === "function"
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
        if (newRole !== "items") {
            return false;
        }

        if (this.isSameDockItemReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeItemIndex(toDropzoneComponent, newIndex);
            if (targetIndex === -1) {
                return false;
            }
            return toDropzoneComponent.getItemIndexById(draggableComponent.getId()) !== targetIndex;
        }

        if (this.isDockItemTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return this.normalizeInsertionIndex(toDropzoneComponent, newIndex) !== -1;
        }

        return false;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (newRole !== "items") {
            return false;
        }

        if (this.isSameDockItemReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeItemIndex(toDropzoneComponent, newIndex);
            return targetIndex !== -1
                ? toDropzoneComponent.moveItemToIndex(draggableComponent.getId(), targetIndex)
                : false;
        }

        if (this.isDockItemTransfer(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            let targetIndex = this.normalizeInsertionIndex(toDropzoneComponent, newIndex);
            return targetIndex !== -1
                ? fromDropzoneComponent.transferItemToDockArea(draggableComponent, toDropzoneComponent, targetIndex)
                : false;
        }

        return false;
    }

}
