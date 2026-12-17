# Build a notebook with two tabs

Start with the [working notebook](../../examples/basic-editor/README.en.md). Write a title in the draft, switch to your notes and come back. Next, give your notebook a third tab for links.

## Run the example locally

Use Git, npm and Node.js 22.22.2 or later on the 22.x line, or 24.15 or later on the 24.x line.

```sh
git clone https://github.com/vinogradsoft/yoomount.git
cd yoomount
npm ci
npm run dev
```

Open the **Loopback** URL in the terminal and follow `/examples/basic-editor/`. The server picks an available port. The demo labels the draft **Черновик** and the notes **Заметки**. Your edits survive a tab switch. Reloading the page restores the original text.

For the full documentation site, run `npm run docs:dev` in the repository root and follow the terminal URL. Choose **English** in the language menu. The site includes the same examples alongside their source code.

## Find the entry point

The [HTML page](../../examples/basic-editor/index.html) loads the CSS, the classic script and [main.js](../../examples/basic-editor/main.js). The script exposes `window.Yoomount`. The application runs as a module, so you can use `await` at the top level.

```js
const {frame, bus, config} = await Yoomount.app.startYoomountApp({
    layout: {children: [tabs]}
});
```

`frame` is the workspace. This call adds it to the document body. `bus` delivers messages and `config` holds the startup settings. To put the editor inside an existing page, use [app.mount](guides/embedding.md).

Read the `tabs` object at the top of `main.js`. The component name selects the class, `role: "center"` chooses a position in the parent and `state.contexts` describes the documents. Each document keeps its `contextId` when you rename or move its tab.

## Add a Sources tab

Add a comma after the last object in `contexts`, then insert this entry.

```js
{contextId: "sources", title: "Sources", content: page("Useful links")}
```

Set `activeContextId: "sources"` and reload. Rename the tab by changing `title` and leave its ID alone. The notebook still opens on Sources.

If you started from the short [README example](../../README.md), declare this helper above `tabs`. It creates an HTML document for each tab.

```js
function page(heading) {
    return {
        component: "HtmlSurface",
        state: {documentHtml: `<h1>${heading}</h1><p contenteditable="true">Start writing</p>`}
    };
}
```

These headings are application constants. `documentHtml` accepts markup. Use text nodes or escape user input before inserting it into HTML.

## Use the notebook on your site

Run `npm run build`. Copy `dist/yoomount.js` and `dist/yoomount.css` to a directory served over HTTP. Copy the notebook HTML and `main.js`, then adjust the script and stylesheet URLs. You can serve the result as static files.

## Use the package with a bundler

This example uses Yoomount 2. In your application directory, install the release candidate with the `next` tag. Without the tag, npm still installs 1.x.

```sh
npm install yoomount@next
```

Import the module and stylesheet from your entry point. This small check should display a progress bar at 65%.

```js
import {app} from "yoomount";
import "yoomount/yoomount.css";

const {frame} = await app.startYoomountApp({
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
});
```

Replace the progress bar with `tabs` once the CSS is in place. See [JavaScript, React and Vue](guides/frameworks.md) for mounting and teardown. The default queue runs on the page. For a Worker, follow the [queue guide](guides/queue.md).

An ES module keeps its exports local. A classic plugin that expects `window.Yoomount` needs an explicit bridge or a module import. See [migrating from 1.x](guides/migration.md).

Next, [control your tabs](components/tabs.md), [split the workspace](components/layout.md) or [edit a poster](guides/poster.md).
