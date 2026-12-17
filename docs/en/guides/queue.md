# Choose a queue and try a Worker

You call `notebook.requestSelectContext("notes")` in a click handler. The next line reads `notebook.getActiveContextId()` and still sees `draft`. What happened?

The first line queued a [command](messages.md). Once the current handler finishes, the tab group can receive the command, make the selection and publish a fact. The same queue delivers that fact to listeners. Your history panel can now read the new selection, even if the user opened the tab with a keyboard shortcut.

**Start with the local queue.** It handles tabs, plugins and [macros](replay.md). Choose a Worker when you want queue management on a separate thread or need to test your plugin across the thread boundary.

## What runs where

```text
Page       sender → postMessage
Worker               receive → enqueue → dequeue → postMessage
Page                                               router → handler → UI
```

The built-in Worker returns messages in arrival order. The page still looks up recipients, calls handlers, runs plugins and draws the UI. A slow document parser will still block the page. Move CPU-intensive work into a separate task of its own and measure the cost of copying large messages.

In the [lazy plugin demo](lazy-plugin.md), the first recipient is a surrogate. It keeps the returned commands in page memory until the real plugin registers. The buffered commands then take another trip through the queue. Watch the map to follow both passes.

| Question | Local queue | Worker queue |
| --- | --- | --- |
| Where do messages wait? | Page memory | A separate thread |
| When can the handler run? | After the current synchronous code | After a message returns to the page |
| Which scripts do I need? | `yoomount.js` | Also `queue-worker.js` |
| How is data copied? | Shallow copy of the body, nested objects may be shared | The browser clones data when crossing threads |
| What changes for macros? | Standard bus API | Same addresses, handlers and log |

## Compare the two modes

Open [Record and replay](../../../examples/replay/README.en.md) and choose **Worker**. In your browser's Network panel, look for `queue-worker.js`. Open **Заметки** (Notes). Below the notebook you should see a selection command and a fact confirming the change.

Switch to **Локальная очередь** (Local queue) and repeat the action. You should see the same messages without a new request for the Worker script. The demo restarts the app when you change queues, which clears the log.

## Connect your own page

Run `npm run build` and serve `dist/queue-worker.js` alongside `dist/yoomount.js` over HTTP. In the [notebook source](../../../examples/basic-editor/main.js), replace the last startup line with this block.

```js
const app = Yoomount.app.createYoomountApp();
const settings = {layout: {children: [tabs]}};
const queueTransport = {type: "worker", url: "/dist/queue-worker.js"};
const source = app.createStaticProvider(settings, {queueTransport});
const {bus, config} = await app.start(source);
console.log(config.getQueueTransportConfig().type);
```

The console should show `worker`. That confirms the configured mode. Switch tabs to confirm delivery.

`/dist/queue-worker.js` starts at the site root. For an application under `/editor/` you might need `/editor/dist/queue-worker.js`. A relative URL like `./dist/queue-worker.js` resolves against the page URL. With a JSON configuration, use the [provider options](../reference/config.md). To go back, omit the second argument to `createStaticProvider` or pass `{queueTransport: {type: "local"}}`.

## Send data that travels well

```js
const command = Yoomount.bus.createJobMessage("TABBED_PANE_SELECT_TAB", {
    family: "command",
    meta: {
        target: {pluginId: "Documents", instanceId: "documents"},
        contextId: "notes"
    }
});
bus.getSender().sendMessage(command);
```

Use plain objects, numbers, strings and arrays. Keep DOM elements, editor instances and callbacks inside the receiving code. Sending a function or DOM node through a Worker raises `DataCloneError`. Leave `meta` alone once sent and construct a new message for the next action.

## Locate a delivery problem

1. **No Worker script, or the script contains HTML.** Open its URL directly. Check that the server serves JavaScript from the same origin as the page.
2. **You see `send` without `dispatch`.** Enable [both trace phases](messages.md). The bus records a send before calling `postMessage`. Check the console for Worker startup and cloning errors.
3. **You see `dispatch` without a tab change.** The message reached the router. Check `bus.getDispatchErrorLog()`, the address, command name and `contextId`.
4. **The tab changes but your code sees the old value.** Wait for the fact for that specific tab. A fixed timeout can expire before delivery.

[How messages travel](messages.md) · [Record and replay](replay.md) · [Startup configuration](../reference/config.md)
