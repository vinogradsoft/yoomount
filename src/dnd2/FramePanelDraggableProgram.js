import DraggableProgram from "./DraggableProgram";

export default class FramePanelDraggableProgram extends DraggableProgram {

    constructor() {
        super("frame-panel");
    }

    dragCondition(draggableHtmlElement, draggableComponent) {
        if (draggableComponent != null
            && typeof draggableComponent.isFramePanelMovable === "function") {
            return draggableComponent.isFramePanelMovable() === true;
        }

        return true;
    }

}
