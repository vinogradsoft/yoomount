# Record and replay a series of actions

A reader switches from the draft to notes and sources, then comes back to find the selection has disappeared. You can replay those three tab commands after each fix. Even when the tabs move, a command still opens the right document by `contextId`.

## Try the recorder

Open [Record and replay](../../../examples/replay/README.en.md).

1. Start on **Черновик** (Draft) and click **Начать запись** (Start recording).
2. Open **Заметки** (Notes), **Источники** (Sources) and **Черновик**. Three steps appear above the tabs. Below them you can see the last command and the group's response.
3. Click **Остановить** (Stop). Open Sources again. The log still has three steps.
4. Click **Повторить** (Replay). The notebook returns to the starting tab and retraces your path. Each step lights up when the tab group reports the selection.
5. Choose **Worker**. The page restarts. Record another sequence and compare it with the [local queue](queue.md).

![The three recorded steps end back on Draft after visits to Notes and Sources](../../assets/replay.png)

A [workspace snapshot](state.md) would show the same tab at either end. The two visits in between are the clues you need to reproduce the bug.

Click the current tab twice. A selection command can still be sent, but the document stays the same and there is no change fact to wait for. The [demo](../../../examples/replay/main.js) sets `store: false` and stores steps in `onRecord`. It compares the requested `contextId` with the last recorded or starting tab. Even a double click before the Worker responds adds at most one switch. Choose a rule for each action. Two presses of an increment button really do add two.

## What a macro captures

A successful switch sends `TABBED_PANE_SELECT_TAB` followed by `TABBED_PANE_ACTIVE_CONTEXT_CHANGED`. Record the command. Replaying it lets the component update its UI and notify listeners. Sending the saved fact as well could notify them twice.

A **macro** is a sequence of commands. Mouse coordinates, pointer movement and text typed into an editor are outside this recording. See [the message bus](messages.md) to trace the messages behind a click.

## Build your own macro

Load the [CSS and browser script](../../../README.md) on a page without an app startup script. Run each block below in the browser console. The result is a notebook with three empty tabs.

### 1. Start recording at startup

```js
const select = "TABBED_PANE_SELECT_TAB";
const tabs = {
    component: "TabbedPane",
    role: "center",
    runtime: {
        pluginId: "Documents", instanceId: "documents",
        transport: {accept: {
            [select]: {family: "command"},
            TABBED_PANE_MOVE_TAB: {family: "command"}
        }}
    },
    state: {
        activeContextId: "draft",
        contexts: [
            {contextId: "draft", title: "Draft", closable: false},
            {contextId: "notes", title: "Notes", closable: false},
            {contextId: "sources", title: "Sources", closable: false}
        ]
    }
};
const recorder = {
    enabled: true, mode: "macro-record", logKey: "tour",
    allow: [select], phases: ["send"], max: 50
};
const settings = {
    layout: {children: [tabs]},
    automation: {recordReplay: {
        recorder,
        replay: {allow: [select], delayMs: 600}
    }}
};
const {frame, bus} = await Yoomount.app.startYoomountApp(settings);
const [notebook] = frame.getChildComponents();
const startTab = notebook.getActiveContextId();
```

The group accepts selection and movement. For now `recorder.allow` records selections and `replay.allow` permits selections during playback. `phases: ["send"]` captures outgoing messages. With `max: 50` only the last 50 entries stay in memory. Stop before the log fills if every step matters.

Click Notes, Sources and Draft in order, or run the following block once. Choose one way so you get three steps.

```js
notebook.requestSelectContext("notes");
notebook.requestSelectContext("sources");
notebook.requestSelectContext("draft");
```

`requestSelectContext` sends a recordable command. `selectContext` changes the tab directly. Use that direct call when restoring the starting state.

### 2. Stop and inspect the steps

```js
bus.setRecorderConfig(null);
const records = (bus.getRecordReplayLog("tour") ?? []).slice();
console.table(records.map(({normalizedName, raw}, index) => ({
    step: index + 1,
    command: normalizedName,
    pane: raw.body.meta.target.instanceId,
    tab: raw.body.meta.contextId
})));
```

`getRecordReplayLog` returns the bus's in-memory array, or `null` before any entries exist. `slice()` preserves the sequence if you clear the log later. Keep the original entries with `raw` for playback. The console table is just a readable summary.

### 3. Check the sequence before sending it

Open Sources while recording is off. Then run this block.

```js
async function repeat(steps, options = {}) {
    const check = Yoomount.bus.createBusReplayPreflight(bus, steps, options);
    if (!check.ok || check.skipped.length > 0) {
        console.warn("Replay stopped before sending commands", check);
        return;
    }

    notebook.selectContext(startTab);
    const result = await Yoomount.bus.replayBusRecords(bus, steps, options);
    console.log(result.replayedCount, result.replayedNames);
    return result;
}

await repeat(records);
```

Preflight checks filters, handlers and policies without sending messages. **Even with `ok: true` there may be entries in `skipped`.** Here every step matters, so the function stops on any skip.

`replayBusRecords` checks again and sends the selected messages in array order. Expect `3` and three command names. Try `await repeat(records.slice(0, 2))` to play just the first two steps. You should end on Sources.

`delayMs: 600` adds a pause after each step. Use `0` to remove it. The original timestamps (`ts`) do not determine playback speed. `replayedCount` counts commands sent. A document may still be loading. Wait for its fact or check its state before asserting the result.

### 4. Include a tab move

Start with the tabs in Draft, Notes, Sources order. Open Sources, move it before Draft and switch to Notes. Clear the log and widen the recording filter first. The earlier `records` copy remains intact.

```js
const actions = [select, "TABBED_PANE_MOVE_TAB"];
bus.ensureRecordReplayLog("tour").length = 0;
bus.setRecorderConfig({...recorder, allow: actions});
notebook.requestSelectContext("sources");
notebook.requestMoveContext("sources", "draft", "before");
notebook.requestSelectContext("notes");
bus.setRecorderConfig(null);
const arrangement = (bus.getRecordReplayLog("tour") ?? []).slice();
const preview = Yoomount.bus.createBusReplayPreflight(bus, arrangement);
console.log(preview.ok, preview.replayableCount, preview.skipped);
```

Why does the check succeed with only two of the three steps ready? Startup allowed only selection for replay. Inspect `preview.skipped[0]`. The move at index `1` is marked `not-allowlisted`. Ignoring the skip would open both tabs but leave their order unchanged.

Wait for Sources to appear on the left. Move it back to the end, then allow both commands for one run.

```js
notebook.moveContext("sources", "notes", "after");
await repeat(arrangement, {allow: actions});
```

Sources should move to the front and Notes should become active. Keep recording off during playback to avoid writing the commands back into the log.

## Troubleshoot a recording

| Symptom | Where to look |
| --- | --- |
| Empty log | Check `logKey`, `recorder.allow` and whether the action went through the bus |
| `not-replay-envelope` | Replay requires a `send` entry with `raw.head === "job"`. Dispatch entries lack the original `raw` envelope |
| `not-allowlisted` or `transient-message` | Inspect `filterDecision`, `replay.allow` and the transient flag. Hover events usually have no place in a macro |
| `missingHandlers` | Verify `meta.target`, room and `transport.accept`. An instance ID may differ across windows |
| `validationErrors`, `causalityPolicyErrors` or `remapPolicyErrors` | Read the issue at the reported zero-based step index |
| Command sent, document still closed | Confirm that the tab with that `contextId` exists |

Restore the starting documents and editor state before replaying actions that close tabs, modify data or save to a server. Playback cannot undo earlier side effects. Use trusted recordings and review `meta` before sharing a log.

[Trace a message](messages.md) · [Choose a queue](queue.md) · [API reference](../reference/api.md)
