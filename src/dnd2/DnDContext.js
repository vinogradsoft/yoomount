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
        this.acceptableComponentNames = acceptableComponentNames;
        this.dropzoneElement = dropzoneElement;
        this.direction = direction;
        this.threshold = threshold;
        this.getIndex = getIndex;
        this.dropCondition = dropCondition;
        this.drop = drop;
    }

    isAvailable(payload = null) {
        // Component DnD is accepted by component identity; native payloads use payload.name.
        let draggableName = payload != null && typeof payload.name === "string" && payload.name.length > 0
            ? payload.name
            : this.manager != null && typeof this.manager.getCurrentDraggableComponentName === "function"
                ? this.manager.getCurrentDraggableComponentName()
                : null;
        return draggableName != null && this.acceptableComponentNames.indexOf(draggableName) !== -1;
    }

}
