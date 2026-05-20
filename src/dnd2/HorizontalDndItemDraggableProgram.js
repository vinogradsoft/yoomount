import DraggableProgram from "./DraggableProgram";

export default class HorizontalDndItemDraggableProgram extends DraggableProgram {

    constructor() {
        super("horizontal-dnd-item-root");
    }

    dragCondition() {
        return true;
    }

    createGhost(draggableComponent) {
        let element = draggableComponent.getHtml().get().cloneNode(true);
        element.classList.add("cmln-horizontal-dnd-item-ghost");
        return {
            items: element,
            default: element,
            draggable: element
        };
    }

}
