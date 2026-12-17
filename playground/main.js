// Отдельный стенд IDE. Каталог и обе вкладки используют один тип плагина.
const targets = ["draft", "outline"].map(instanceId => ({
    pluginId: "DevMonacoMarkdownEditor", instanceId
}));

function documentTab(target) {
    const id = target.instanceId;
    return {
        contextId: id,
        title: id + ".md",
        contextData: {resourceUri: "file:///notes/" + id + ".md", language: "markdown"},
        content: {
            component: "EditorShell",
            runtime: {pluginId: "Document", instanceId: id + "-shell"},
            children: [{
                component: "ExternalPluginHost",
                role: "editor",
                runtime: {pluginId: "MarkdownHost", instanceId: id + "-host"},
                state: {target, runtimeProfile: "dom-bound", hiddenBindingMode: "keep-bound"}
            }]
        }
    };
}

const tabs = {
    component: "TabbedPane",
    role: "pane:documents",
    runtime: {
        pluginId: "Documents", instanceId: "documents", room: "ide.tabs",
        transport: {accept: {
            TABBED_PANE_SELECT_TAB: {family: "command"},
            TABBED_PANE_CLOSE_TAB: {family: "command"},
            TABBED_PANE_MOVE_TAB: {family: "command"},
            TABBED_PANE_UPDATE_TAB: {family: "command"}
        }}
    },
    state: {activeContextId: "draft", contexts: targets.map(documentTab)}
};

const split = {
    component: "SplitPane",
    role: "center",
    runtime: {pluginId: "Workspace", instanceId: "workspace"},
    state: {collapseSinglePane: false, panes: [{id: "documents", minSizePx: 210}]},
    children: [tabs]
};

await Yoomount.app.startYoomountApp({
    plugins: {
        catalog: [{
            manifestRef: "/playground/monaco/monacoMarkdownPlugin.manifest.js",
            self: {src: "/dist/dev-monaco-plugin.js", type: "text/javascript"}
        }],
        assembly: targets.map(target => ({target, activation: {eager: false}}))
    },
    layout: {children: [split]}
});
