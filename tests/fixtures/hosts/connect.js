import {app} from "yoomount";
import "yoomount/yoomount.css";

export function connectEditor(host, source) {
    let closed = false;
    let editor;

    app.mount(host, source)
        .then(instance => {
            if (closed) instance.destroy();
            else editor = instance;
        })
        .catch(error => {
            if (!closed) host.textContent = error.message;
        });

    return () => {
        closed = true;
        editor?.destroy();
    };
}
