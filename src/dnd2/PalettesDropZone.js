import DropZoneProgram from "./DropZoneProgram";

export default class PalettesDropZone extends DropZoneProgram {

    getAcceptable() {
        return ['Slot'];
    }

    normalizeSlotIndex(component, index) {
        let slots = component != null && typeof component.getSlots === "function"
            ? component.getSlots()
            : [];
        if (!Number.isInteger(index) || slots.length < 1) {
            return -1;
        }
        if (index < 0 || index >= slots.length) {
            return -1;
        }
        return index;
    }

    isSamePaletteSlotReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent) {
        return draggableComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && toDropzoneComponent != null
            && typeof draggableComponent.getId === "function"
            && typeof toDropzoneComponent.getSlotIndexById === "function"
            && typeof toDropzoneComponent.moveSlotToIndex === "function"
            && toDropzoneComponent.getSlotIndexById(draggableComponent.getId()) !== -1;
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
        if (!this.isSamePaletteSlotReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return false;
        }

        let targetIndex = this.normalizeSlotIndex(toDropzoneComponent, newIndex);
        if (targetIndex === -1) {
            return false;
        }

        return toDropzoneComponent.getSlotIndexById(draggableComponent.getId()) !== targetIndex;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (!this.isSamePaletteSlotReorder(draggableComponent, fromDropzoneComponent, toDropzoneComponent)) {
            return false;
        }

        let targetIndex = this.normalizeSlotIndex(toDropzoneComponent, newIndex);
        if (targetIndex === -1) {
            return false;
        }

        return typeof toDropzoneComponent.requestMoveSlotToIndex === "function"
            ? toDropzoneComponent.requestMoveSlotToIndex(draggableComponent.getId(), targetIndex)
            : toDropzoneComponent.moveSlotToIndex(draggableComponent.getId(), targetIndex);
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
        targetIndexHtml
    ) {
        toDropzoneComponent.getUI().insertGhost(toDropzoneComponent, ghost.draggable, newRole, targetIndexHtml); // по умолчанию
    }

    insertProhibitedFeedback(
        draggableComponent,
        fromDropzoneComponent,
        oldIndex,
        oldRole,
        toDropzoneComponent,
        newIndex,
        newRole,
        ghost,
        targetIndexHtml
    ) {

    }

}
