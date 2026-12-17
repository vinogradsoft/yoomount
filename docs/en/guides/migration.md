# From a script tag to an ES module

Suppose you have the [two-tab notebook](../getting-started.md) running on a standalone page and want to move it into an application that uses a bundler. Keep the tab configuration. All you need to change is how the page loads Yoomount and its styles.

## Replace the HTML tags

On a page with a classic script, these two lines load the stylesheet and expose `window.Yoomount`.

```html
<link rel="stylesheet" href="./dist/yoomount.css">
<script src="./dist/yoomount.js"></script>
```

Run `npm install yoomount` in your application directory. Remove both tags from the HTML and add these imports at the top of the module that opens the editor.

```js
import * as Yoomount from "yoomount";
import "yoomount/yoomount.css";
```

Existing calls to `Yoomount.app.mount(...)` and references to `Yoomount.components` now use a local name. Loading both the script and the module creates two sets of classes and registries. A plugin might register a component in one registry while the editor looks for it in the other.

Without a bundler, keep the stylesheet `<link>`. Inside a `<script type="module">`, use `import * as Yoomount from "./dist/yoomount.mjs"` in place of the package import.

## Share the same library instance with a plugin

An ES module keeps its names local. If you write the plugin, import the classes it needs from `"yoomount"`. If an existing plugin reads `window.Yoomount` at startup, expose the reference first, then load the plugin.

```js
window.Yoomount = Yoomount;
await import("./my-plugin.js");
```

Replace `./my-plugin.js` with the path to your file. Order matters here. A static `import "./my-plugin.js"` runs before the assignment, even if you write it on the last line.

## Check the configuration and Worker URLs

If the configuration is already in memory, pass it to `Yoomount.app.mount` as in the [embedding example](embedding.md). To load it from a server, save the [minimal configuration](../reference/config.md) as `editor.json` next to the page. For a [Worker queue](queue.md), copy `dist/queue-worker.js` from the package to a public `dist` directory on your site.

```js
const app = Yoomount.app.createYoomountApp();
const source = app.createUrlProvider({
    url: "./editor.json",
    queueTransport: {type: "worker", url: "./dist/queue-worker.js"}
});
const editor = await app.start(source);
```

Both URLs resolve relative to the page. Check the Network panel for the JSON file and Worker script. The minimal configuration displays a progress bar at 65%. To try the local queue, remove `queueTransport` and reload.

## Check an editing session

1. Restore your own configuration. Type in a document, switch tabs and return. The text should still be there.
2. Trigger a plugin command. For an on-demand plugin, verify [delivery of the first command](lazy-plugin.md).
3. Save a [workspace snapshot](state.md) and open it in another window.
4. Call `editor.destroy()` when leaving the page. Try closing the [two notebooks](../../../examples/embedded/README.en.md) in either order.

Attach [DevTools](devtools.md) to inspect components and message routes. If the page hosts several editors, give each one [a separate debug object](embedding.md#inspect-a-single-instance).

[API stability](../reference/stability.md) · [JavaScript, React and Vue](frameworks.md) · [Troubleshooting](../troubleshooting.md)
