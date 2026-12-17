# Restore the workspace

A reader drags an inspector wider and moves two tabs. Save a snapshot so that the next session opens with that layout.

## Save the current arrangement

In the [notebook](../../../examples/basic-editor/main.js), keep the startup layout as `initialConfig`. Wire `saveLayout` to an explicit save action.

```js
const initialConfig = {layout: {children: [tabs]}};
const key = "notebook.layout.v1";
const saved = localStorage.getItem(key);
const {frame} = await Yoomount.app.startYoomountApp(
    saved ? JSON.parse(saved) : initialConfig
);

function saveLayout() {
    localStorage.setItem(key, JSON.stringify(frame.toConfig()));
}
```

Reorder the tabs, call `saveLayout()` and reload. To reset the example, run `localStorage.removeItem("notebook.layout.v1")` and reload again. In an application, handle malformed JSON, storage limits and changes to your snapshot format.

`frame.toConfig()` collects settings from the components. User edits in a `contenteditable` area or a plugin may live only in its DOM or data model. Save documents separately and reopen them using a stable key such as `contextData.resourceUri`. Check whether the configuration itself contains private text or markup before choosing where to store it.

When two components [share a model](shared-model.md), save the data once. Restore a single model and pass its reference to both views. JSON preserves values. Your application reconstructs the relationships.

## When to record a sequence

If a user switches tabs and returns to the draft, the initial and final snapshots can look identical. To reproduce a problem during that round trip, keep the starting state, record the commands and replay them on a copy of the document.

The [recording guide](replay.md) covers filtering, preflight checks and replaying part of a sequence. Try it in the [live recorder](../../../examples/replay/README.en.md).
