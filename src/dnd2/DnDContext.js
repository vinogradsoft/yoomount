export default class DndContext {

    constructor(component, role, manager, dropzoneSettings, acceptableComponentNames, dropzoneElement,
                direction, threshold, getIndex, dropCondition, addSelectorsActive,
                removeSelectorsActive, drop) {
        this.addSelectorsActive = addSelectorsActive;
        this.removeSelectorsActive = removeSelectorsActive;
        this.component = component;
        this.role = role;
        this.manager = manager;
        this.dropzoneSettings = dropzoneSettings;
        this.dropzoneAcceptable = acceptableComponentNames;
        this.dropzoneElement = dropzoneElement;
        this.direction = direction;
        this.threshold = threshold;
        this.getIndex = getIndex;
        this.dropCondition = dropCondition;
        this.drop = drop;
    }

    isAvailable() {
        // Acceptability is based on component identity, not on draggable program format.
        let draggableName = this.manager != null && typeof this.manager.getCurrentDraggableComponentName === "function"
            ? this.manager.getCurrentDraggableComponentName()
            : null;
        return draggableName != null && this.dropzoneAcceptable.indexOf(draggableName) !== -1;
    }

}
