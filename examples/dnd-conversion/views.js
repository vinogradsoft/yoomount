const {ComponentUI} = Yoomount.components;
const {createDataRoleTemplate} = Yoomount.theme;

const arrows = `<div class="arrows" data-dnd-no-drag>
    <button type="button" data-shift="-1">↑</button>
    <button type="button" data-shift="1">↓</button>
</div>`;

const filmTemplate = createDataRoleTemplate({
    html: `<article class="film" data-dnd-draggable>
        <div class="poster" aria-hidden="true"></div>
        <div class="details">
            <strong></strong>
            <span class="credits"></span>
            <span class="length"></span>
            <pre></pre>
        </div>
        ${arrows}
        <button type="button" class="add" data-dnd-no-drag>＋</button>
    </article>`
});
const showTemplate = createDataRoleTemplate({
    html: `<article class="show" data-dnd-draggable>
        <time></time>
        <div class="details">
            <strong></strong>
            <span class="length"></span>
            <pre></pre>
            <button type="button" class="discuss" data-dnd-no-drag>Обсуждение +10 мин</button>
        </div>
        ${arrows}
    </article>`
});

class CardUI extends ComponentUI {
    installDomListeners(item) {
        this.root = item.getHtml().get();
        this.root.onclick = event => {
            const button = event.target.closest("button");
            if (!button) return;
            const list = item.getParent();
            if (button.hasAttribute("data-shift")) {
                const index = list.items().indexOf(item);
                list.move(item, index + Number(button.dataset.shift));
            } else {
                this.activate(item);
            }
        };
    }

    uninstallDomListeners() {
        if (this.root) this.root.onclick = null;
        this.root = null;
    }

    transform(item) {
        const root = item.getHtml()?.get();
        if (!root) return;
        const model = item.getModel();
        const {title, minutes} = model;
        root.querySelector("strong").textContent = title;
        root.querySelector(".length").textContent = minutes + " мин";
        root.querySelector("pre").textContent = JSON.stringify(model, null, 2);
        this.render(root, model);
    }
}

export class FilmUI extends CardUI {
    getBuiltinRoleTemplate() { return filmTemplate; }

    activate(film) { film.getParent().addToSchedule(film); }

    render(root, {title, poster, director, year}) {
        root.querySelector(".poster").dataset.art = poster;
        root.querySelector(".credits").textContent = director + " · " + year;
        const label = "Добавить «" + title + "» в программу";
        root.querySelector(".add").setAttribute("aria-label", label);
        root.querySelector(".add").title = label;
    }
}

export class ScreeningUI extends CardUI {
    getBuiltinRoleTemplate() { return showTemplate; }

    activate(show) { show.toggleDiscussion(); }

    render(root, {discussion}) {
        root.querySelector(".discuss").setAttribute("aria-pressed", String(discussion));
    }
}

function clock(minutes) {
    const pad = n => String(n).padStart(2, "0");
    return pad(Math.floor(minutes / 60) % 24) + ":" + pad(minutes % 60);
}

export class ListUI extends ComponentUI {
    constructor(role) {
        super();
        const films = role === "films";
        this.template = createDataRoleTemplate({
            html: `<section class="panel">
                <div class="heading">
                    <h2>${films ? "Каталог" : "Программа"}</h2>
                    <output></output>
                </div>
                <div class="track ${role}" data-ym-role="${role}"
                     data-dnd-dropzone="${role}" data-dnd-role="${role}"></div>
            </section>`,
            roles: [role]
        });
    }

    getBuiltinRoleTemplate() { return this.template; }

    transform(list) {
        if (!list.isDocumentInserted()) return;
        const role = list.listRole;
        const track = list.getRoleTarget(role);
        if (!track) return;
        const items = list.items();
        items.forEach((item, index) => {
            const root = item.getHtml()?.get();
            if (!root) return;
            // Движок на время переноса снимает оригинал с экрана.
            if (track.children[index] !== root) item.mountToDom(role, index);
            for (const button of root.querySelectorAll("[data-shift]")) {
                const step = Number(button.dataset.shift);
                button.disabled = index + step < 0 || index + step >= items.length;
                button.setAttribute("aria-label", item.getModel().title + (step < 0 ? " выше" : " ниже"));
            }
        });
        if (role === "shows") this.showTimes(list);
        else track.parentElement.querySelector("output").textContent = "Фильмов · " + items.length;
    }

    showTimes(schedule, moving = null, index = null, preview = null) {
        // Считаем время на временном массиве. Дети остаются на своих местах в модели.
        const shows = schedule.items().filter(show => show !== moving);
        if (moving) shows.splice(index, 0, moving);
        let start = 18 * 60;
        for (const show of shows) {
            if (show === moving) preview.dataset.start = clock(start);
            else show.getHtml().get().querySelector("time").textContent = clock(start);
            start += show.duration();
        }
        const summary = schedule.getHtml().get().querySelector("output");
        summary.textContent = shows.length ? "18:00 — " + clock(start) : "Начало в 18:00";
    }
}
