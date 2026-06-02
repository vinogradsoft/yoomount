import DraggableProgram from "./DraggableProgram";

export default class DockItemDraggableProgram extends DraggableProgram {

    constructor() {
        super("dock-item");
    }

    dragCondition(draggableHtmlElement, draggableComponent) {
        if (draggableComponent != null
            && typeof draggableComponent.isDockItemMovable === "function") {
            return draggableComponent.isDockItemMovable() === true;
        }
        if (draggableComponent != null
            && typeof draggableComponent.isFramePanelMovable === "function") {
            return draggableComponent.isFramePanelMovable() === true;
        }

        return true;
    }

    createGhost(draggableComponent) {
        let element = draggableComponent.getHtml().get().cloneNode(true);
        return {
            items: element,
            default: element,
            draggable: element
        };
    }

}
