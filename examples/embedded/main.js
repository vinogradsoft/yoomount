import {notebook} from "./pages.js";

async function connect(section) {
    const slot = section.querySelector(".slot");
    const button = section.querySelector("button");
    const status = section.querySelector("output");
    let editor;
    let snapshot;

    async function toggle() {
        button.disabled = true;
        try {
            if (editor) {
                snapshot = document.querySelector("input").checked ? editor.frame.toConfig() : null;
                editor.destroy();
                editor = null;
                status.textContent = snapshot ? "destroy() · Вкладки сохранены" : "destroy() · Окно закрыто";
            } else {
                editor = await Yoomount.app.mount(slot, snapshot ?? notebook(section.id));
                status.textContent = snapshot ? "mount() · Вкладки восстановлены" : "mount() · Окно открыто";
            }
            button.textContent = editor ? "Закрыть" : "Открыть";
            button.setAttribute("aria-expanded", String(Boolean(editor)));
        } finally {
            button.disabled = false;
        }
    }

    await toggle();
    button.addEventListener("click", toggle);
}

await Promise.all([...document.querySelectorAll(".shelf section")].map(connect));
