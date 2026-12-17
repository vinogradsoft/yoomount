# Tabs and documents

The [notebook](../../../examples/basic-editor/README.en.md) has one `TabbedPane` and two documents. Try renaming or moving a tab. You can still find the same document by its `contextId`.

## Describe a tab

| Field | Meaning |
| --- | --- |
| `contextId` | Stable document ID, unique in this group |
| `title` | Text on the tab |
| `closable` | Set to `false` to remove the close action |
| `content` | The component displayed in the editor area |
| `contextData` | Application metadata, such as a resource URI or language |

Set `state.activeContextId` for the initial selection. The `retain-mounted` strategy keeps documents mounted when you switch away. This helps retain an in-memory draft. If each tab has an expensive editor, try `active-mounted` and check how your application saves data on unmount. For a single editor reused across documents there is also `shared-editor`.

## Change the notebook from code

Replace the last line of [main.js](../../../examples/basic-editor/main.js) with this block. The notebook is the frame's only direct child.

```js
const {frame} = await Yoomount.app.startYoomountApp({layout: {children: [tabs]}});
const [notebook] = frame.getChildComponents();

notebook.openContext({contextId: "links", title: "Links", content: page("Sources")});
notebook.selectContext("links");
notebook.updateContext("links", {title: "Sources"});
notebook.moveContext("links", "draft", "before");
console.log(notebook.getActiveContextId());
```

Call `notebook.closeContext("links")` to close it. Read `notebook.getContextDescriptors()` to inspect the current order. The descriptor reports the title as `label`, while `openContext` and `updateContext` take `title`.

## Connect user actions to the bus

Declare commands on the receiving group's `runtime.transport.accept`. Use `family: "command"` for each one.

| Action | Command |
| --- | --- |
| Choose a document | `TABBED_PANE_SELECT_TAB` |
| Close a document | `TABBED_PANE_CLOSE_TAB` |
| Reorder tabs | `TABBED_PANE_MOVE_TAB` |
| Request a property change | `TABBED_PANE_UPDATE_TAB` |

Two permanent tabs need selection and movement. Lock the whole group with `state.closeMode: "locked"`, or set `closable: false` on individual tabs. You only need a close route for tabs the user can close. The programmatic update command is optional.

[Layout diagnostics](../reference/config.md) report missing routes at startup. Use `notebook.canRequestRuntimeCommand("TABBED_PANE_MOVE_TAB")` to check a connected group's route before showing your own move button. A valid route still requires a valid tab ID.

`selectContext` changes selection directly. `requestSelectContext` sends an intent through the configured transport. If another component needs to react, wait for `TABBED_PANE_ACTIVE_CONTEXT_CHANGED`. See [how messages reach the right notebook](../guides/messages.md).
