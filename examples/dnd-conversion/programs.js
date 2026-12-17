const {DraggableProgram, DropZoneProgram} = Yoomount.components;

export class CardDrag extends DraggableProgram {
    dragCondition() {
        return true;
    }

    createGhost(item) {
        const ghost = super.createGhost(item);
        ghost.draggable.removeAttribute("id");
        ghost.draggable.inert = true;
        ghost.draggable.classList.add("preview");
        return ghost;
    }
}

// В каталоге можно только изменить порядок своих фильмов.
export class ListDrop extends DropZoneProgram {
    getAcceptable() {
        return ["FilmCard"];
    }

    dropCondition(item, from, oldIndex, oldRole, to, newIndex, newRole) {
        return from === to && oldRole === newRole && newRole === to.listRole &&
            oldIndex !== newIndex && to.canMove(item, newIndex);
    }

    drop(item, from, oldIndex, oldRole, to, newIndex, newRole) {
        return to.move(item, newIndex);
    }
}

// В программе те же правила сортировки и ещё один путь для входящего фильма.
export class ScheduleDrop extends ListDrop {
    getAcceptable() {
        return ["FilmCard", "Screening"];
    }

    dropCondition(item, from, oldIndex, oldRole, to, newIndex, newRole) {
        if (from === to) return super.dropCondition(item, from, oldIndex, oldRole, to, newIndex, newRole);
        return oldRole === "films" && newRole === "shows" &&
            from.getChildInRole(oldRole, oldIndex) === item && to.canSchedule(item, newIndex);
    }

    insertGhost(item, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex) {
        super.insertGhost(item, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex);
        to.getUI().showTimes(to, item, newIndex, ghost.draggable);
    }

    removeGhostFeedback(item, from, oldIndex, oldRole, to) {
        to.getUI().showTimes(to);
    }

    drop(item, from, oldIndex, oldRole, to, newIndex, newRole) {
        if (from === to) return to.move(item, newIndex);
        return to.schedule(item, newIndex);
    }
}
