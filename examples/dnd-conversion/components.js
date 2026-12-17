import {CardDrag, ListDrop, ScheduleDrop} from "./programs.js";
import {FilmUI, ScreeningUI, ListUI} from "./views.js";

const {Container} = Yoomount.components;

export class FilmCard extends Container {
    constructor(film) {
        super();
        this.name = "FilmCard";
        this.model = film;
        this.setDraggableProgram(new CardDrag("film"));
        this.setUI(new FilmUI());
    }

    getModel() { return this.model; }

    duration() { return this.model.minutes; }
}

export class Screening extends Container {
    constructor({title, minutes}) {
        super();
        this.name = "Screening";
        this.model = {title, minutes, discussion: false};
        this.setDraggableProgram(new CardDrag("screening"));
        this.setUI(new ScreeningUI());
    }

    getModel() { return this.model; }

    duration() {
        return this.model.minutes + (this.model.discussion ? 10 : 0);
    }

    toggleDiscussion() {
        this.model.discussion = !this.model.discussion;
        this.getParent().transform(this);
    }
}

class SortableList extends Container {
    constructor(name, role, drop) {
        super();
        this.name = name;
        this.listRole = role;
        this.setDropZoneProgram(role, drop);
        this.setUI(new ListUI(role));
    }

    items() { return this.getChildrenInRole(this.listRole); }

    canMove(item, index) {
        return item.getParent() === this && item.getRole() === this.listRole &&
            Number.isInteger(index) && index >= 0 && index < this.items().length;
    }

    move(item, index) {
        if (!this.canMove(item, index)) return false;
        if (!this.moveChildToRoleIndex(item, this.listRole, index)) return false;
        this.transform(this);
        return true;
    }
}

export class Catalog extends SortableList {
    constructor(addToSchedule) {
        super("Catalog", "films", new ListDrop());
        this.addToSchedule = addToSchedule;
    }
}

export class Schedule extends SortableList {
    constructor() {
        super("Schedule", "shows", new ScheduleDrop());
        this.keepFilm = false;
    }

    canSchedule(film, index) {
        return film instanceof FilmCard && film.getParent() instanceof Catalog &&
            film.getRole() === "films" && Number.isInteger(index) && index >= 0 && index <= this.items().length;
    }

    schedule(film, index = this.items().length) {
        if (!this.canSchedule(film, index)) return false;
        const catalog = film.getParent();
        const {title, minutes} = film.getModel();
        const show = new Screening({title, minutes});
        if (this.insertChild(show, "shows", index) !== show) {
            show.getUI().uninstallUI(show);
            return false;
        }

        // Карточка нужна до тех пор, пока мы не вставили сеанс.
        if (!this.keepFilm) {
            if (!catalog.removeComponent(film)) {
                this.removeComponent(show);
                show.getUI().uninstallUI(show);
                return false;
            }
            film.getUI().uninstallUI(film);
        }
        catalog.transform(catalog);
        this.transform(this);
        return true;
    }
}
