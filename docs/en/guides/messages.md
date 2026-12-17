# How panels talk to each other

A button opens the notes tab. A status bar shows the current document. Now add a keyboard shortcut and a macro that opens the same tab. Where should you update the status bar?

Have the button, shortcut and macro all send the same **command**. Let the tab group decide whether it can switch documents. When it does, it publishes a **fact**. The status bar listens to that fact and works with every way of opening a document.

If two charts display the same measurements, [give them a shared model](shared-model.md). They can both observe a single edit without sending values back and forth. For independent plugins that need to exchange messages, see [rooms and subscriptions](rooms.md).

## Follow one click

In [Record and replay](../../../examples/replay/README.en.md), select **Заметки** (Notes). The bottom of the page shows two messages even when recording is off.

| When | Message | Who acts on it |
| --- | --- | --- |
| You ask to open Notes | `TABBED_PANE_SELECT_TAB` · `command` | The addressed tab group receives `contextId: "notes"` |
| The active document changes | `TABBED_PANE_ACTIVE_CONTEXT_CHANGED` · `fact` | Listeners see both `contextId` and `previousContextId` |

The **message bus** queues each message, finds the right handler and delivers its data. The fact takes a second trip through the queue.

```text
Button, tab or keyboard shortcut
    ↓  command to open notes
Queue → documents tab group → select document
    ↓  fact that draft changed to notes
Queue → status bar, history and other listeners
```

For a local change, call `notebook.selectContext("notes")`. For a recordable action, use `notebook.requestSelectContext("notes")` or address the command yourself. A sender can work without a reference to the component. It can even start before the recipient loads. The [lazy route planner](lazy-plugin.md) uses a surrogate to collect points during that interval.

## Address the right group

Imagine a group of documents on the left and an inspector with its own tabs on the right. Both use `TabbedPane`. Give each one an address in `runtime`.

```js
const documents = {pluginId: "Tabs", instanceId: "documents", room: "editor.documents"};
const inspector = {pluginId: "Tabs", instanceId: "properties", room: "editor.inspector"};
```

- `pluginId` identifies a role that multiple instances can fill.
- `instanceId` identifies one instance. Keep it unique within the app.
- `room` specifies a path. Commands use an exact room. Subscribers can listen to [one room, a branch or every room](rooms.md).
- `contextId` selects a document **inside** the addressed group.

Under `runtime.transport`, declare incoming commands and requests in `accept`, outgoing messages in `publish` and incoming events and facts in `subscribe`. Commands and requests normally have a single recipient. Several listeners can react to a fact or event.

## Open Notes from a separate button

In the [two-tab notebook](../../../examples/basic-editor/main.js), the group is `Documents`, the instance is `documents` and there is no custom room. The group already accepts `TABBED_PANE_SELECT_TAB` in the `command` family.

Replace the final startup line with `const {bus} = await Yoomount.app.startYoomountApp({layout: {children: [tabs]}});`. Run the following code from your button.

```js
const message = Yoomount.bus.createJobMessage("TABBED_PANE_SELECT_TAB", {
    family: "command",
    meta: {
        target: {pluginId: "Documents", instanceId: "documents"},
        contextId: "notes"
    }
});
bus.getSender().sendMessage(message);
```

For the first group in the previous section, add `room: "editor.documents"` next to `family` and change the target's `pluginId` to `"Tabs"`. The [poster editor](poster.md) uses the same approach to address a selected canvas.

`sendMessage` queues the message and returns `undefined`. Even with `await`, you can read the old selection. If the next action needs the new document, wait for the fact announcing its selection. The [Worker queue](queue.md) follows the same pattern.

## Track down a duplicate update

If the status bar updates twice, first count the commands and facts. In the notebook, replace the send code above with this trace configuration, then switch tabs once.

```js
bus.setRecorderConfig({
    enabled: true, mode: "trace-all-bus", logKey: "tabs-trace",
    recordableFamilies: ["command", "fact"], phases: ["send", "dispatch"], max: 40
});
```

`recordableFamilies` explicitly enables both commands and facts. The optional `allowFamilies` filter can narrow that set. It cannot add a family to the recording.

After the change, stop recording and inspect the trace.

```js
bus.setRecorderConfig(null);
const trace = bus.getRecordReplayLog("tabs-trace") ?? [];
console.table(trace.map(({phase, normalizedName, causality}) => ({
    phase, name: normalizedName,
    id: causality?.messageId,
    parent: causality?.causationId,
    chain: causality?.correlationId
})));
```

For one switch, expect a trace like this. The IDs are illustrative.

| phase | name | id | parent | chain |
| --- | --- | --- | --- | --- |
| send | TABBED_PANE_SELECT_TAB | m1 | | m1 |
| dispatch | TABBED_PANE_SELECT_TAB | m1 | | m1 |
| send | TABBED_PANE_ACTIVE_CONTEXT_CHANGED | m2 | m1 | m1 |
| dispatch | TABBED_PANE_ACTIVE_CONTEXT_CHANGED | m2 | m1 | m1 |

Four rows describe two messages. Each `messageId` appears once at `send` and again at `dispatch`, just before the router calls the handler. The fact gets its own ID. Its `causationId` points to the command. Their shared `correlationId` lets you follow the chain through unrelated traffic.

For a long trace, keep one row per send and find the chain of the first selection.

```js
const sent = trace.filter(entry => entry.phase === "send");
const first = sent.find(entry => entry.normalizedName === "TABBED_PANE_SELECT_TAB");
const chain = Yoomount.bus.getBusTraceChain(sent, first?.causality?.correlationId);
console.table(chain?.messages ?? []);
```

Two commands with different IDs suggest a second click handler. One command and one fact suggest a duplicate status bar subscription. If you see `dispatch` without a visible change, check `bus.getDispatchErrorLog()` and confirm that the target document exists.

[Inspect a chain in DevTools](devtools.md) · [Choose a queue](queue.md) · [Replay a macro](replay.md) · [Add a plugin](plugins.md)
