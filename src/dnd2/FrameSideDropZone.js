import DropZoneProgram from "./DropZoneProgram";

const FRAME_SIDE_ROLES = ["left", "right"];

function isFrameSideRole(role) {
    return FRAME_SIDE_ROLES.indexOf(role) !== -1;
}

function getRoleChildren(component, role) {
    if (component == null || typeof component.getChildrenInRole !== "function") {
        return [];
    }

    let children = component.getChildrenInRole(role);
    return Array.isArray(children) ? children : [];
}

export default class FrameSideDropZone extends DropZoneProgram {

    constructor(threshold = 0.3) {
        super(threshold, "vertical");
    }

    getAcceptable() {
        return ["Palettes", "Instruments"];
    }

    isFrameSideMove(draggableComponent, fromDropzoneComponent, toDropzoneComponent, oldRole, newRole) {
        return draggableComponent != null
            && fromDropzoneComponent != null
            && fromDropzoneComponent === toDropzoneComponent
            && typeof draggableComponent.getParent === "function"
            && draggableComponent.getParent() === toDropzoneComponent
            && isFrameSideRole(oldRole)
            && isFrameSideRole(newRole);
    }

    normalizeReorderIndex(component, role, index) {
        let children = getRoleChildren(component, role);
        if (!Number.isInteger(index) || children.length < 1) {
            return -1;
        }
        if (index < 0 || index >= children.length) {
            return -1;
        }
        return index;
    }

    normalizeTransferIndex(component, role, index) {
        let children = getRoleChildren(component, role);
        if (!Number.isInteger(index)) {
            return -1;
        }
        if (index < 0 || index > children.length) {
            return -1;
        }
        return index;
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
        if (!this.isFrameSideMove(draggableComponent, fromDropzoneComponent, toDropzoneComponent, oldRole, newRole)) {
            return false;
        }

        if (oldRole === newRole) {
            let targetIndex = this.normalizeReorderIndex(toDropzoneComponent, newRole, newIndex);
            return targetIndex !== -1 && oldIndex !== targetIndex;
        }

        return this.normalizeTransferIndex(toDropzoneComponent, newRole, newIndex) !== -1;
    }

    drop(draggableComponent, fromDropzoneComponent, oldIndex, oldRole, toDropzoneComponent, newIndex, newRole) {
        if (!this.isFrameSideMove(draggableComponent, fromDropzoneComponent, toDropzoneComponent, oldRole, newRole)) {
            return false;
        }

        let moved = false;
        if (oldRole === newRole) {
            let targetIndex = this.normalizeReorderIndex(toDropzoneComponent, newRole, newIndex);
            moved = targetIndex !== -1
                && typeof toDropzoneComponent.moveChildToRoleIndex === "function"
                && toDropzoneComponent.moveChildToRoleIndex(draggableComponent, newRole, targetIndex);
        } else {
            let targetIndex = this.normalizeTransferIndex(toDropzoneComponent, newRole, newIndex);
            moved = targetIndex !== -1
                && typeof toDropzoneComponent.transferChildToRoleIndex === "function"
                && toDropzoneComponent.transferChildToRoleIndex(draggableComponent, newRole, targetIndex);
            if (moved && typeof draggableComponent.setPosition === "function") {
                draggableComponent.setPosition(newRole);
            }
        }

        if (moved && typeof toDropzoneComponent.transform === "function") {
            toDropzoneComponent.transform(toDropzoneComponent);
        }
        return moved;
    }

}
