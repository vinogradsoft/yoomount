import DraggableProgram from "./DraggableProgram";

export default class SlotDraggableProgram extends DraggableProgram {

    constructor() {
        super("slot-root");
    }

    dragCondition(draggableHtmlElement, draggableComponent) {
        return true;
    }

}
