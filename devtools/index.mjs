import {InspectionSession} from "./session.mjs";
import {itemsFor, sections} from "./views.mjs";

const template = `
    <section class="ymdt" data-ym-role="tools-root" aria-label="Yoomount DevTools">
        <header class="ymdt-bar">
            <strong>Yoomount <span>DevTools</span></strong>
            <span data-count></span>
            <button type="button" data-pause aria-pressed="false">Пауза</button>
            <button type="button" data-clear>Очистить</button>
            <button type="button" data-refresh>Обновить</button>
        </header>
        <div class="ymdt-nav" role="tablist" aria-label="Раздел инспектора"></div>
        <div class="ymdt-tools">
            <input type="search" placeholder="Фильтр" aria-label="Фильтр списка" autocomplete="off">
            <span data-summary></span>
            <button type="button" data-replay hidden>Повторить</button>
        </div>
        <div class="ymdt-body" role="tabpanel">
            <div class="ymdt-list"></div>
            <div class="ymdt-detail"></div>
        </div>
        <footer class="ymdt-foot" aria-live="polite"></footer>
    </section>`;

const hints = {
    Components: "Выберите компонент. В редакторе появится контур его элемента.",
    Plugins: "Выберите экземпляр, чтобы посмотреть его адрес, состояние и подписки.",
    Rooms: "В комнате видны маршруты и объявления участников.",
    Messages: "Выполните действие в редакторе. Send — отправка, dispatch — доставка из очереди.",
    Timeline: "Выполните действие в редакторе. Одна строка объединяет этапы одной цепочки сообщений.",
    Replay: "Отметьте команды. Они изменят состояние редактора в исходном порядке.",
    DnD: "Начните перетаскивание в редакторе, чтобы увидеть источник и место приёма."
};

function node(tag, text, name) {
    const result = document.createElement(tag);
    if (text != null) result.textContent = text;
    if (name) result.className = name;
    return result;
}

function json(value) {
    const seen = new WeakSet();
    return JSON.stringify(
        value,
        (key, item) => {
            if (typeof item === "bigint") return String(item);
            if (item && typeof item === "object") {
                if (seen.has(item)) return "[…]";
                seen.add(item);
            }
            return item;
        },
        2
    );
}

function inspectorComponent(api) {
    class InspectorUI extends api.components.ComponentUI {
        getBuiltinRoleTemplate() {
            return api.theme.createDataRoleTemplate({html: template, roles: []});
        }
    }
    const component = new api.components.Container();
    component.setName("Inspector");
    component.setUI(new InspectorUI());
    return component;
}

function connect(root, session, section) {
    const find = selector => root.querySelector(selector);
    const nav = find(".ymdt-nav");
    const list = find(".ymdt-list");
    const detail = find(".ymdt-detail");
    const filter = find("input");
    const replay = find("[data-replay]");
    const pause = find("[data-pause]");
    const summary = find("[data-summary]");
    const foot = find("footer");
    const frame = session.editor.frame.getHtml().get();
    const controller = new AbortController();
    const {signal} = controller;
    let selected = null;
    let outlined = null;
    let pending;

    function outline(element) {
        if (outlined === element) return;
        outlined?.classList.remove("ymdt-inspected");
        outlined = element;
        outlined?.classList.add("ymdt-inspected");
    }

    function describe(row) {
        detail.replaceChildren();
        if (!row) {
            detail.append(node("p", filter.value ? "Совпадений нет." : hints[section], "ymdt-empty"));
            return;
        }
        detail.append(node("strong", row.title));
        if (row.steps) {
            for (const step of row.steps) {
                const point = node("div", null, "ymdt-point");
                point.append(node("span", "+" + step.ms + " ms"), node("b", step.phase), node("code", step.name));
                detail.append(point);
            }
        }
        const data = typeof row.detail === "function" ? row.detail() : row.detail;
        detail.append(node("pre", json(data)));
    }

    function makeItem(row, active) {
        const item = node("div", null, "ymdt-item");
        if (section === "Replay") {
            const control = node("input");
            control.type = "checkbox";
            control.dataset.step = row.key;
            control.checked = session.selected.has(Number(row.key));
            control.disabled = session.playing;
            control.setAttribute("aria-label", "Повторить " + row.title + " " + row.subtitle);
            item.append(control);
        }
        const button = node("button");
        button.type = "button";
        button.dataset.entry = row.key;
        button.setAttribute("aria-pressed", String(row.key === active));
        button.style.paddingInlineStart = 12 + Math.min(row.depth ?? 0, 8) * 13 + "px";
        const text = node("span");
        text.append(node("b", row.title), node("small", row.subtitle));
        const tag = node("code", row.tag);
        if (row.tag === "dispatch" || row.tag === "ok") tag.className = "ymdt-green";
        button.append(text, tag);
        item.append(button);
        return item;
    }

    function render() {
        if (session.closed) return;
        const active = document.activeElement;
        const focused = list.contains(active) ? active.dataset : null;
        const query = filter.value.trim().toLowerCase();
        const all = itemsFor(section, session);
        const rows = all.filter(row =>
            [row.key, row.title, row.subtitle, row.tag].join(" ").toLowerCase().includes(query)
        );
        const current = rows.find(row => row.key === selected);
        if (!current) {
            selected = null;
            outline(null);
        } else if (section === "Components") outline(current.element);
        const count = session.records.length;
        find("[data-count]").textContent = count + " / " + session.limit;
        find("[data-count]").dataset.live = String(!session.paused);
        find("[data-clear]").disabled = session.playing;
        summary.textContent = "Строк — " + rows.length + (query ? " из " + all.length : "");
        pause.textContent = session.paused ? "Продолжить" : "Пауза";
        pause.setAttribute("aria-pressed", String(session.paused));
        replay.hidden = section !== "Replay";
        replay.disabled = session.playing || !session.selected.size;
        replay.textContent = session.playing ? "Отправка…" : "Повторить (" + session.selected.size + ")";
        let hint = hints[section];
        if (section === "DnD" && session.drag) hint = session.drag;
        if (section === "Replay") {
            hint = !session.allowed.size
                ? "Повтор выключен. Укажите allowReplay при подключении панели."
                : session.status || hint + " Разрешено — " + [...session.allowed].join(", ");
        }
        if (foot.textContent !== hint) foot.textContent = hint;
        const activeKey = current?.key ?? rows[0]?.key;
        list.replaceChildren(...rows.map(row => makeItem(row, activeKey)));
        if (!rows.length)
            list.append(node("p", query ? "Попробуйте другой фильтр." : "Пока нет записей.", "ymdt-empty"));
        if (focused) {
            const control = [...list.querySelectorAll("button, input")].find(element =>
                focused.entry ? element.dataset.entry === focused.entry : element.dataset.step === focused.step
            );
            control?.focus({preventScroll: true});
        }
        describe(current ?? rows[0]);
    }

    function refresh() {
        if (session.closed || pending) return;
        pending = requestAnimationFrame(() => {
            pending = null;
            try {
                render();
            } catch (error) {
                foot.textContent = "Ошибка диагностики. " + error.message;
            }
        });
    }

    function show(name) {
        if (session.closed) return;
        if (!sections.includes(name)) throw new RangeError("Unknown DevTools section " + name);
        section = name;
        outline(null);
        selected = null;
        filter.value = "";
        list.scrollTop = detail.scrollTop = 0;
        for (const tab of nav.children) {
            const current = tab.textContent === name;
            tab.setAttribute("aria-selected", String(current));
            tab.tabIndex = current ? 0 : -1;
        }
        find('[role="tabpanel"]').setAttribute("aria-label", name);
        render();
    }

    for (const name of sections) {
        const tab = node("button", name);
        tab.type = "button";
        tab.setAttribute("role", "tab");
        tab.addEventListener("click", () => show(name), {signal});
        nav.append(tab);
    }

    nav.addEventListener(
        "keydown",
        event => {
            const index = sections.indexOf(section);
            const target = {ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: sections.length - 1}[event.key];
            if (target === undefined) return;
            event.preventDefault();
            show(sections[(target + sections.length) % sections.length]);
            nav.querySelector('[aria-selected="true"]').focus();
        },
        {signal}
    );
    filter.addEventListener("input", refresh, {signal});
    list.addEventListener(
        "click",
        event => {
            const entry = event.target.closest("[data-entry]");
            if (!entry) return;
            selected = entry.dataset.entry;
            detail.scrollTop = 0;
            render();
        },
        {signal}
    );
    list.addEventListener(
        "change",
        event => {
            const id = Number(event.target.dataset.step);
            if (event.target.checked) session.selected.add(id);
            else session.selected.delete(id);
            session.status = "";
            render();
        },
        {signal}
    );
    replay.addEventListener(
        "click",
        async () => {
            const done = session.replay();
            refresh();
            await done;
            refresh();
        },
        {signal}
    );
    pause.addEventListener(
        "click",
        () => {
            session.paused = !session.paused;
            refresh();
        },
        {signal}
    );
    find("[data-clear]").addEventListener(
        "click",
        () => {
            session.clear();
            refresh();
        },
        {signal}
    );
    find("[data-refresh]").addEventListener("click", refresh, {signal});

    let source = "";
    for (const type of ["dragstart", "dragenter", "drop", "dragend"]) {
        frame.addEventListener(
            type,
            event => {
                if (session.paused) return;
                const element = event.target;
                if (type === "dragstart")
                    source =
                        element.closest("[data-ym-context-id]")?.dataset.ymContextId ||
                        element.closest("[data-ym-role]")?.dataset.ymRole ||
                        "drag";
                const zone = element.closest("[data-dnd-dropzone]")?.dataset.dndDropzone;
                if (type !== "dragend" || !session.drag?.startsWith("drop")) {
                    session.drag = [type, source, zone].filter(Boolean).join(" → ");
                }
                if (section === "DnD") refresh();
            },
            {capture: true, signal}
        );
    }

    const observer = new MutationObserver(changes => {
        if (changes.every(change => root.contains(change.target))) return;
        if (["Components", "Plugins", "Rooms", "DnD"].includes(section)) refresh();
    });
    observer.observe(frame, {subtree: true, childList: true});
    session.start(refresh);
    return {
        show,
        refresh,
        disconnect() {
            controller.abort();
            observer.disconnect();
            cancelAnimationFrame(pending);
            outline(null);
            session.close();
        }
    };
}

export async function attachDevTools(editor, target, options = {}) {
    if (editor.bus.isDisposed()) throw new Error("Cannot inspect a closed editor");
    const api = options.api ?? (await import("../yoomount.mjs"));
    const session = new InspectionSession(api, editor, options);
    const section = options.section ?? "Components";
    const template = api.theme.createDataRoleTemplate({
        html: '<div class="ymdt-frame" data-ym-role="frame-root"><div data-ym-role="inspector"></div></div>',
        roles: ["inspector"]
    });
    const shell = await api.app.mount(target, {theme: {templates: {Frame: template}}}, {debugTarget: null});
    try {
        if (editor.bus.isDisposed()) throw new Error("Cannot inspect a closed editor");
        const inspector = inspectorComponent(api);
        shell.frame.addTo("inspector", inspector);
        const view = connect(inspector.getHtml().get(), session, section);
        shell.onDestroy(view.disconnect);
        shell.onDestroy(editor.onDestroy(shell.destroy));
        view.show(section);
        return {show: view.show, refresh: view.refresh, destroy: shell.destroy};
    } catch (error) {
        shell.destroy();
        throw error;
    }
}
