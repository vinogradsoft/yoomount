if (new URLSearchParams(location.search).has("compact")) document.body.classList.add("compact");
const poster = await fetch("./poster.html").then(response => response.text());
const target = {pluginId: "Poster", instanceId: "cover"};
const room = "exhibition.design";

const canvas = {
    component: "HtmlSurface",
    runtime: {...target, room},
    state: {documentHtml: poster, resourceUri: "poster.html", viewportId: "desktop"}
};

const documents = {
    component: "TabbedPane",
    role: "pane:pages",
    runtime: {
        pluginId: "Documents", instanceId: "exhibition",
        transport: {accept: {
            TABBED_PANE_SELECT_TAB: {family: "command"},
            TABBED_PANE_MOVE_TAB: {family: "command"}
        }}
    },
    state: {
        activeContextId: "poster",
        contexts: [
            {contextId: "poster", title: "Афиша", closable: false, content: canvas},
            {
                contextId: "notes", title: "Заметки", closable: false,
                content: {
                    component: "HtmlSurface",
                    state: {documentHtml: `<style>body{margin:10%;font:18px/1.6 system-ui}</style>
                        <h1>Как изменить афишу</h1>
                        <p>Выберите заголовок, дату или планету на первой вкладке.
                        В поле «Цвет» введите <b>coral</b>, <b>mint</b> или <b>ink</b> и нажмите Set.</p>
                        <p>Изменения видны до перезагрузки страницы.</p>`}
                }
            }
        ]
    }
};

// Инспектор получает выбор из общей комнаты, а изменения отправляет конкретному холсту.
const properties = {
    component: "HtmlSelectionInspector",
    role: "pane:properties",
    runtime: {pluginId: "Properties", instanceId: "inspector", room},
    state: {
        surfaceTarget: target,
        attributeControls: [
            {attribute: "data-tone", label: "Цвет", type: "text", placeholder: "coral, mint, ink"},
            {attribute: "title", label: "Подсказка", type: "text"}
        ]
    }
};

const narrow = matchMedia("(max-width: 520px)");
const orientation = () => narrow.matches ? "vertical" : "horizontal";
const pagesSize = () => Math.round(narrow.matches
    ? Math.min(innerHeight - (document.body.classList.contains("compact") ? 190 : 250), 390)
    : Math.min(innerWidth - 238, innerWidth * 0.69));
const split = {
    component: "SplitPane",
    role: "center",
    runtime: {
        pluginId: "Workspace", instanceId: "workspace",
        transport: {accept: {SPLIT_PANE_RESIZE: {family: "command"}}}
    },
    state: {
        orientation: orientation(),
        panes: [{id: "pages", sizePx: Math.max(200, pagesSize()), minSizePx: 200}, {id: "properties", minSizePx: 164}]
    },
    children: [documents, properties]
};

const {bus, frame} = await Yoomount.app.startYoomountApp({layout: {children: [split]}});
const [workspace] = frame.getChildComponents();
narrow.addEventListener("change", () => {
    workspace.setOrientation(orientation());
    workspace.setPaneSizePx("pages", pagesSize());
});
document.querySelector("#restore").addEventListener("click", () => location.reload());
const surface = bus.getPluginInstanceResolver().resolve(target);
surface.getComponent().selectNodeById("headline");
