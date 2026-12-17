# Mount two independent notebooks

A travel site shows two notebooks side by side. The reader can compare routes, close a notebook and reopen it without losing the place in the other one.

In the [two notebooks example](../../../examples/embedded/README.en.md), select **Маршрут** (Route) in the first book. Close it with **Закрыть**, reopen it and repeat with the checkbox cleared. Try dragging the route tab before the journal in just one book.

## Reserve space on the page

Pass `app.mount` an element in the current document or a selector that resolves to one. Give it a height. In a grid or flex layout, `min-width: 0` lets the container shrink when the tab titles are long.

```html
<link rel="stylesheet" href="./dist/yoomount.css">
<article>
  <h2>White Sea</h2>
  <div id="notebook" style="height: 360px; min-width: 0"></div>
  <button id="close" type="button">Close</button>
</article>
<script type="module">
  import {app} from "./dist/yoomount.mjs";

  const editor = await app.mount("#notebook", {
    layout: {children: [{
      component: "TabbedPane", role: "center",
      runtime: {
        pluginId: "Tabs", instanceId: "notes",
        transport: {accept: {
          TABBED_PANE_SELECT_TAB: {family: "command"},
          TABBED_PANE_MOVE_TAB: {family: "command"}
        }}
      },
      state: {contexts: [
        {contextId: "journal", title: "Journal", closable: false},
        {contextId: "route", title: "Route", closable: false}
      ]}
    }]}
  });

  document.querySelector("#close").onclick = () => editor.destroy();
</script>
```

The editor adds its own root inside the container. Closing the editor preserves the heading, the button and any content the host already had. For a full-page workspace see [the first notebook](../getting-started.md).

## Understand the boundary

Both [configurations](../../../examples/embedded/pages.js) use the address `Tabs / notes`. Each mount has its own bus, queue, theme manager and drag engine. Identical addresses in two editors act on different objects.

Tab selection and reordering use separate commands. This notebook accepts both. To make individual tabs closable, remove `closable: false` and add `TABBED_PANE_CLOSE_TAB` to [the same group](../components/tabs.md).

You can set a different tab template on each `editor.theme`. Host CSS and scripts still share the page. Scope your selectors to the host. To let both books read the same data, pass them a [shared model](shared-model.md).

## Choose what survives closing

```js
let snapshot;
let editor;

async function openBook(host, initialConfig) {
    editor = await app.mount(host, snapshot ?? initialConfig);
}

function closeBook(remember) {
    if (!editor) return;
    snapshot = remember ? editor.frame.toConfig() : undefined;
    editor.destroy();
    editor = undefined;
}
```

Take the snapshot **before** destruction. In [the example](../../../examples/embedded/main.js), each book has its own `snapshot` and `editor` variables. A [workspace snapshot](state.md) captures the order and selected tab. Persist your plugin's document data separately.

## Release resources

Call `editor.destroy()` before removing the host. This disconnects the editor's listeners, unregisters participants and terminates its own Worker. Calling it again returns `false`. Register cleanup for resources that your application creates.

```js
const timer = setInterval(saveDraft, 30_000);
editor.onDestroy(() => clearInterval(timer));
```

A mount can still be waiting for configuration when a user leaves. Arrange to destroy a late result and handle a rejected mount. The [framework guide](frameworks.md) includes a reusable helper.

## Inspect a single instance

Connect [DevTools](devtools.md) to a specific editor or supply your own debug object.

```js
const debug = {};
const book = await app.mount("#notebook", config, {debugTarget: debug});
console.log(debug.__YM_BOOTSTRAP_DEBUG__.runtime.getComponentTreeRows());
book.destroy();
```

A classic script can opt into page-wide debug globals with `data-yoomount-debug`. When multiple editors use that same target it points to the latest startup. Separate objects make it easier to inspect two books at once.

[Position components](theme-layout.md) · [Route messages](rooms.md) · [API reference](../reference/api.md)
