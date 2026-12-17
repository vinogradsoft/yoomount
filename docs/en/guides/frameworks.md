# Use Yoomount with JavaScript, React and Vue

Let your application own navigation and the page around the editor. Give Yoomount a single empty container. Each time the page goes away, release the editor that belonged to that container.

## Prepare a host

[Install the package](../getting-started.md) in an application whose bundler supports CSS imports. Save the [two-tab layout](../../../tests/fixtures/hosts/layout.json) as `layout.json` next to your entry point. Give the host a height.

```css
.editor { height: 360px; min-width: 0; }
```

## Return cleanup immediately

A user can leave while `app.mount` is waiting for a configuration file. This [helper](../../../tests/fixtures/hosts/connect.js) returns a cleanup function right away. If the editor exists, cleanup closes it. If startup finishes later, the handler destroys the late result. The underlying network request can still complete.

```js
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
```

Save the helper as `connect.js`. The second argument can be a configuration object or a provider such as `app.createYoomountApp().createUrlProvider({url: "./layout.json"})`. These examples use a JSON import.

## Plain JavaScript

Start with `<div id="editor" class="editor"></div>` and a `<button id="close">Close</button>` on the page.

```js
import {connectEditor} from "./connect.js";
import source from "./layout.json";

const close = connectEditor(document.querySelector("#editor"), source);
document.querySelector("#close").onclick = close;
```

Call `connectEditor` again to reopen the editor. To remember the active tab, take a [snapshot](embedding.md) before calling `destroy()`.

## React

The effect runs with a connected host. React can run cleanup when the component unmounts and before the effect starts again. Keep the configuration object stable across renders to avoid rebuilding the workspace on every keystroke.

```jsx
import {useEffect, useRef} from "react";
import {connectEditor} from "./connect.js";
import source from "./layout.json";

export default function Editor() {
    const host = useRef(null);
    useEffect(() => connectEditor(host.current, source), [source]);
    return <div ref={host} className="editor" />;
}
```

The [React test application](../../../tests/fixtures/hosts/react/main.js) uses `StrictMode`. Even if the first startup resolves after cleanup, the page ends up with a single editor.

## Vue

The template ref is available in `onMounted`. Use `onBeforeUnmount` to close the editor while its container is still in the document.

```vue
<script setup>
import {onBeforeUnmount, onMounted, ref} from "vue";
import {connectEditor} from "./connect.js";
import source from "./layout.json";

const host = ref(null);
let close;
onMounted(() => { close = connectEditor(host.value, source); });
onBeforeUnmount(() => close?.());
</script>

<template>
    <div ref="host" class="editor"></div>
</template>
```

The [Vue test application](../../../tests/fixtures/hosts/vue/main.js) uses `h` to render the same container without compiling a template. The cleanup callback can live in a local variable.

## Test navigation

Run `npm run test:hosts` in the Yoomount checkout. The script installs the packed library in three temporary applications. In each one Chrome closes the editor while a JSON request is pending, reopens it, selects a tab and closes it again. The test counts live editors and Workers across three cycles.

Try leaving your own page on a slow connection. If two editors appear, check effect cleanup. If you see a blank area, check the host height, the stylesheet and the JSON response.

[Independent editors](embedding.md) · [Worker queue](queue.md) · [Saving state](state.md)
