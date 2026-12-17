# Inspect an editor with DevTools

The receiver reads “Mars · signal 1”. Which instance handled the command? How many times did it run? Who updated the label? Attach Yoomount DevTools to a single editor to see its components, bus participants and messages side by side.

## Trace a signal

Open [Signals from orbit](../../../examples/devtools/README.en.md). Click **Очистить** (Clear), choose **Марс** (Mars) and click **Принять сигнал** (Receive signal). **Timeline** shows two chains. One belongs to the tab switch. Select the second one, headed `RECEIVE_SIGNAL`.

![Mars is active and Timeline shows the command and its reply at send and dispatch](../../assets/devtools.png)

| Phase | What happened |
| --- | --- |
| `send · RECEIVE_SIGNAL` | The page addressed a command to `Receiver / antenna` |
| `dispatch · RECEIVE_SIGNAL` | The Worker returned the message and the bus began delivery |
| `send · SIGNAL_RECEIVED` | The receiver handled the command and reported the signal number |
| `dispatch · SIGNAL_RECEIVED` | The fact returned from the queue. Subscriber `Screen / display` can update the label |

Each send and dispatch pair shares a `messageId`. The fact gets its own ID. Its `causationId` points to the command and their common `correlationId` ties the chain together. Elapsed milliseconds start at the first visible phase and can include queue time and work on the page.

If a send has no dispatch, check the [queue and Worker URL](queue.md). If delivery started, open **Rooms → space.radio**. The command should have an owner and the fact a subscriber. In **Plugins**, find the instances and compare `accept`, `publish` and `subscribe`. Look for handler errors in `editor.bus.getDispatchErrorLog()`.

## Attach the inspector

Give the inspector a container next to your editor with a height such as 540px. The panel runs its own Yoomount frame, `Inspector` and bus. Clicking inside the panel leaves the editor trace alone.

```js
import {app} from "yoomount";
import "yoomount/yoomount.css";

const editor = await app.mount("#editor", config);

async function inspect() {
    const {attachDevTools} = await import("yoomount/devtools");
    await import("yoomount/devtools.css");
    return attachDevTools(editor, "#tools", {
        section: "Messages",
        limit: 200,
        allowReplay: ["TABBED_PANE_SELECT_TAB"]
    });
}

const tools = await inspect();
tools.show("Rooms");
```

Call `inspect()` on development pages only. With a bundler the example loads the styles alongside the module. With classic browser scripts, include `dist/yoomount.css`, `dist/devtools/devtools.css` and `dist/yoomount.js` first. Pass that same library instance through `api`, as in the [demo source](../../../examples/devtools/main.js).

```js
import {attachDevTools} from "./dist/devtools/index.mjs";

const panel = await attachDevTools(editor, "#tools", {api: window.Yoomount});
```

`tools.destroy()` disconnects the panel and leaves the editor open. When you call `editor.destroy()` the panel disconnects automatically.

## Where to look

| Section | What to inspect |
| --- | --- |
| **Components** | Select a tree row to outline its visible component. Check the path, role, `contextId` and address |
| **Plugins** | Find an `instanceId`, its type, state and message declarations. For a [surrogate](lazy-plugin.md), check the buffer |
| **Rooms** | Compare the sender's room with the routes and [subscription scopes](rooms.md) |
| **Messages** | Filter by name, room or address. Select a row to see its data and route in the current bus table |
| **Timeline** | Find the command that caused a fact. One chain can cross several plugins |
| **Replay** | Select permitted commands to replay them in their original order |
| **DnD** | Drag a tab to see its source and drop zone. Select a program and check its [theme markers](custom-dnd.md) |

**Пауза** (Pause) stops collecting entries while the editor continues running. **Очистить** (Clear) clears the inspector's history and selection. Your application's macro recording survives. **Обновить** (Refresh) is useful if subscriptions changed without a message or DOM change. In code call `tools.refresh()`.

## Replay only what you need

Select Mars, receive a signal and open Vega. In **Replay**, check the move to Mars and click **Повторить** (Replay). The tab changes and the receiver keeps its count. Only tab selection is in `allowReplay`.

Replay is off by default. Allow exact command names whose effects you understand in the current state. The inspector keeps sent commands, excludes its own replays from the list and checks all selected steps before starting. One failed check stops the whole sequence. Replay affects the **live editor**. Wait for a fact in **Messages** to verify the result. For a reusable macro, [record the sequence](replay.md) and keep its starting state.

## Keep the log small

The panel retains the latest 200 entries by default. Set `limit` to an integer from 1 to 5000. A send and its dispatch occupy two entries. Large payloads are copied too. Review any document text before sharing a screenshot.

For a few names in the console, use a subscription. The bus copies observations with `structuredClone`. Values that cannot be cloned never reach this observer.

```js
const stop = editor.bus.observeMessages(({phase, payload}) => {
    const message = phase === "send" ? payload.body : payload;
    console.log(phase, message.name, message.meta?.messageId);
});

// When you finish inspecting the editor
stop();
```

[Read the bus trace](messages.md) · [Editor lifecycle](embedding.md) · [API stability](../reference/stability.md)
