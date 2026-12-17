import {connectEditor} from "../connect.js";

export function open(parent, source) {
    const host = document.createElement("div");
    parent.append(host);
    const close = connectEditor(host, source);
    return () => {
        close();
        host.remove();
    };
}
