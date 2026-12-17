import {app, bootstrap} from "yoomount";
import "yoomount/yoomount.css";

const workerUrl = new URL("yoomount/queue-worker.js", import.meta.url);
async function verify() {
    const loader = new bootstrap.PluginManifestModuleLoader();
    const manifest = await loader.loadManifest("./fixture.manifest.js");
    const host = document.createElement("section");
    document.body.append(host);
    const editor = await app.mount(host, {
        layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
    });
    const {frame} = editor;
    const root = frame.getHtml().get();
    const worker = new Worker(workerUrl);
    try {
        const echo = await new Promise((resolve, reject) => {
            worker.onmessage = event => resolve(event.data.name);
            worker.onerror = () => reject(new Error("Worker failed to load from " + workerUrl));
            worker.postMessage({body: {name: "probe"}});
        });
        const styled = getComputedStyle(root).display === "flex";
        const value = frame.getChildComponents()[0].getValue();
        const isolated = host.contains(root) && !window.__YM_DEBUG_BUS__ && !window.__YM_BOOTSTRAP_DEBUG__;
        editor.destroy();
        const ok = isolated && !host.children.length && !window.Yoomount &&
            manifest.identity.id === "Notes" && styled && value === 65 && echo === "probe";
        return {ok, styled, value, echo, plugin: manifest.identity.id};
    } finally {
        worker.terminate();
        editor.destroy();
    }
}

verify().then(window.finish, error => window.finish({ok: false, error: error.stack}));
