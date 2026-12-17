const target = {pluginId: "WordCounter", instanceId: "draft"};

await Yoomount.app.startYoomountApp({
    plugins: {
        catalog: [{
            manifestRef: new URL("./counter.manifest.js", import.meta.url).href,
            self: {src: new URL("./counter.js", import.meta.url).href, type: "text/javascript"}
        }],
        assembly: [{target, activation: {eager: false}}]
    },
    layout: {
        children: [{
            component: "ExternalPluginHost",
            role: "center",
            runtime: {pluginId: "NotesHost", instanceId: "notes"},
            state: {target, runtimeProfile: "dom-bound", visible: true}
        }]
    }
});
