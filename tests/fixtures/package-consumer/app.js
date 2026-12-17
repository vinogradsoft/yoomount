import {app, bootstrap} from "yoomount";
import "yoomount/yoomount.css";

const workerUrl = new URL("yoomount/queue-worker.js", import.meta.url);
async function verify() {
    const loader = new bootstrap.PluginManifestModuleLoader();
    const manifest = await loader.loadManifest("./fixture.manifest.js");
    const {frame, bus} = await app.startYoomountApp({
        layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
    });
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
        const ok = !window.Yoomount && manifest.identity.id === "Notes" && styled && value === 65 && echo === "probe";
        return {ok, styled, value, echo, plugin: manifest.identity.id};
    } finally {
        worker.terminate();
        bus.getQueueTransport().dispose();
    }
}

verify().then(window.finish, error => window.finish({ok: false, error: error.stack}));
