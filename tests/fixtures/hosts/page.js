import {app} from "yoomount";
import {open} from "./app/main.js";

const application = app.createYoomountApp();
const url = new URL("yoomount/queue-worker.js", import.meta.url);
const parent = document.querySelector("#app");
const toggle = document.querySelector("button");
let close;

toggle.onclick = () => {
    if (close) {
        close();
        close = null;
    } else {
        const source = application.createUrlProvider({
            url: "./layout.json",
            queueTransport: {type: "worker", url: url.href}
        });
        close = open(parent, source);
    }
    toggle.textContent = close ? "Close" : "Open";
};
