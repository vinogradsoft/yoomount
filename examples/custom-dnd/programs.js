const {DraggableProgram, DropZoneProgram} = Yoomount.components;

// Источник решает, можно ли начать перенос, и создаёт один образец для всей операции.
export class SlideDrag extends DraggableProgram {
    constructor() {
        super("slide-card");
    }

    dragCondition(root, slide) {
        return slide.getId() !== "cover";
    }

    createGhost(slide) {
        const ghost = super.createGhost(slide);
        ghost.draggable.removeAttribute("id");
        ghost.draggable.inert = true;
        ghost.draggable.classList.add("slide-preview");
        slide.getParent().report("createGhost", slide.getLabel());
        return ghost;
    }

    dragend(slide) {
        slide.getParent().report("dragend", "Перенос завершён");
    }
}

// Зона принимает слайды только из собственной ленты.
export class SlideDrop extends DropZoneProgram {
    constructor() {
        super(0.35, "horizontal");
    }

    getAcceptable() {
        return ["Slide"];
    }

    dropCondition(slide, from, oldIndex, oldRole, to, newIndex, newRole) {
        return from === to && oldRole === "items" && newRole === "items" &&
            oldIndex !== newIndex && to.canMove(slide, newIndex);
    }

    insertGhost(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex) {
        super.insertGhost(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex);
        ghost.dropzoneElement.dataset.preview = String(newIndex);
        to.report("insertGhost", "Примеряем позицию " + (newIndex + 1));
    }

    removeGhostFeedback(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost) {
        delete ghost.dropzoneElement.dataset.preview;
    }

    insertProhibitedFeedback(slide, from, oldIndex, oldRole, to, ...rest) {
        super.insertProhibitedFeedback(slide, from, oldIndex, oldRole, to, ...rest);
        to.report("insertProhibitedFeedback", "Обложка должна остаться первой");
    }

    drop(slide, from, oldIndex, oldRole, to, newIndex, newRole) {
        const moved = to.moveSlide(slide, newIndex);
        if (moved) to.report("drop", "Новая позиция — " + (newIndex + 1));
        return moved;
    }
}
