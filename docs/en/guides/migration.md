# Migrate from Yoomount 1.x

Start with one existing workspace and a copy of its configuration. Keep the current layout while you check script loading, plugin activation and saved documents. Add more editors once the first one works.

## Load the matching CSS and JavaScript

For a classic script, keep your `Yoomount.app` calls and link the stylesheet from the same archive in the page head.

```html
<link rel="stylesheet" href="./dist/yoomount.css">
<script src="./dist/yoomount.js"></script>
```

The package entry point now exposes an ES module. This import preserves existing references to `Yoomount.app` and `Yoomount.components`.

```js
import * as Yoomount from "yoomount";
import "yoomount/yoomount.css";
```

Check any classic plugins that read `window.Yoomount`. Prefer importing from the same package in those plugins. As a temporary bridge, set `window.Yoomount = Yoomount` before loading a classic plugin. Loading the classic build and the module together creates two sets of constructors and registries.

The JavaScript build targets Chrome and Edge 110, Firefox 110 and Safari 16. Test your custom templates and plugins on the browsers you support. Include any polyfills your application requires.

## Supply the configuration explicitly

An empty `startDefault()` gives you an empty workspace with a local queue. If you previously relied on automatic project file discovery, supply a URL. This example keeps a Worker queue and loads `editor.json` next to the page.

```js
const app = Yoomount.app.createYoomountApp();
const source = app.createUrlProvider({
    url: "./editor.json",
    queueTransport: "./dist/queue-worker.js"
});
const editor = await app.start(source);
```

Serve `queue-worker.js` from the same build. Omit `queueTransport` for the [local queue](queue.md). Already have the settings in memory? Pass them to `app.start(config)`. A [minimal configuration](../reference/config.md) helps isolate path errors.

## Opt into debugging

Use `editor.bus` to send commands and `editor.frame` to reach the component tree. An ordinary startup leaves the page's debug globals alone. To support a local tool that expects `window.__YM_BOOTSTRAP_DEBUG__`, add an attribute to your existing script.

```html
<script src="./dist/yoomount.js" data-yoomount-debug></script>
```

For two editors pass [separate debug objects](embedding.md#inspect-a-single-instance) or attach [DevTools](devtools.md) to a particular editor.

## Check an editing session

1. Type in a document, switch tabs and return. Verify that its content survived.
2. Trigger a plugin command. For an on-demand plugin, verify [delivery of the first command](lazy-plugin.md).
3. Restore a copy of your old settings, then open a [new snapshot](state.md) in a second window.
4. For embedded workspaces call `editor.destroy()` on navigation. Try closing the [two notebooks](../../../examples/embedded/README.en.md) in either order.

[API stability](../reference/stability.md) · [Embedding](embedding.md) · [Troubleshooting](../troubleshooting.md)
