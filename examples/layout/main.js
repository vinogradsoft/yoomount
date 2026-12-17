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

const split = {
    component: "SplitPane",
    role: "center",
    runtime: {
        pluginId: "Workspace", instanceId: "workspace",
        transport: {accept: {SPLIT_PANE_RESIZE: {family: "command"}}}
    },
    state: {panes: [{id: "pages", sizePx: Math.round(innerWidth * 0.69), minSizePx: 220}, {id: "properties", minSizePx: 200}]},
    children: [documents, properties]
};

const {bus} = await Yoomount.app.startYoomountApp({layout: {children: [split]}});
document.querySelector("#restore").addEventListener("click", () => location.reload());
const surface = bus.getPluginInstanceResolver().resolve(target);
surface.getComponent().selectNodeById("headline");
