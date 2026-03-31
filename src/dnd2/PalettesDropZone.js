import DropZoneProgram from "./DropZoneProgram";

export default class PalettesDropZone extends DropZoneProgram {

    getAcceptable() {
        return ['Slot'];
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
        if (fromDropzoneComponent === toDropzoneComponent && oldIndex === newIndex) {
            return false;
        }
        return true;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (fromDropzoneComponent === toDropzoneComponent) {
            fromDropzoneComponent.removeComponent(draggableComponent);
            toDropzoneComponent.insertChild(draggableComponent, newRole, newIndex);
        } else {
            toDropzoneComponent.insertChild(draggableComponent, newRole, newIndex);
        }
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
