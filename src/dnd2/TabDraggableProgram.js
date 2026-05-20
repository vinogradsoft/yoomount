import DraggableProgram from "./DraggableProgram";

export default class TabDraggableProgram extends DraggableProgram {

    constructor() {
        super("tab-root");
    }

    dragCondition() {
        return true;
    }

    createGhost(draggableComponent) {
        let element = draggableComponent.getHtml().get().cloneNode(true);
        element.classList.add("cmln-tab-dnd-ghost");
        return {
            tabs: element,
            default: element,
            draggable: element
        };
    }

}
