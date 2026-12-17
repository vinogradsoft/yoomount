import {attachDevTools} from "/dist/devtools/index.mjs";
import {tabs, connectReceiver} from "./receiver.js";

const editor = await Yoomount.app.mount("#editor", {
    layout: {children: [tabs]},
    queueTransport: {type: "worker", url: "/dist/queue-worker.js"}
});

const receive = document.querySelector("#receive");
receive.onclick = connectReceiver(editor, document.querySelector("output"));
receive.disabled = false;

const toggle = document.querySelector("#toggle");
let tools;
async function toggleInspector() {
    toggle.disabled = true;
    try {
        if (tools) {
            tools.destroy();
            tools = null;
        } else {
            tools = await attachDevTools(editor, "#tools", {
                api: Yoomount,
                allowReplay: ["TABBED_PANE_SELECT_TAB"]
            });
        }
        toggle.textContent = tools ? "Отключить DevTools" : "Подключить DevTools";
        toggle.setAttribute("aria-expanded", String(Boolean(tools)));
    } finally {
        toggle.disabled = false;
    }
}

await toggleInspector();
toggle.onclick = toggleInspector;
