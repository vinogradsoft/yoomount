// Вкладки получают команды через шину. Сначала разрешим действия, видимые в интерфейсе.
const tabs = {
    component: "TabbedPane",
    role: "center",
    runtime: {
        pluginId: "Documents",
        instanceId: "documents",
        transport: {
            accept: {
                TABBED_PANE_SELECT_TAB: {family: "command"},
                TABBED_PANE_CLOSE_TAB: {family: "command"},
                TABBED_PANE_MOVE_TAB: {family: "command"}
            }
        }
    },
    state: {
        activeContextId: "draft",
        contexts: [
            {contextId: "draft", title: "Черновик", content: page("Начните с заголовка")},
            {contextId: "notes", title: "Заметки", content: page("Что стоит добавить в статью?")}
        ]
    }
};

function page(heading) {
    return {
        component: "HtmlSurface",
        state: {
            documentHtml: `<style>body{margin:8%;font:18px/1.5 system-ui;color:#232333}</style>
                <h1>${heading}</h1><p contenteditable="true">Здесь можно писать…</p>`
        }
    };
}

await Yoomount.app.startYoomountApp({layout: {children: [tabs]}});
