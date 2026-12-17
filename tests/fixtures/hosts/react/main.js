import {createElement, StrictMode, useEffect, useRef} from "react";
import {createRoot} from "react-dom/client";
import {connectEditor} from "../connect.js";

function Editor({source}) {
    const host = useRef(null);
    useEffect(() => connectEditor(host.current, source), [source]);
    return createElement("div", {ref: host});
}

export function open(parent, source) {
    const root = createRoot(parent);
    root.render(createElement(StrictMode, null, createElement(Editor, {source})));
    return () => root.unmount();
}
