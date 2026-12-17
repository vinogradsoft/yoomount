# Choose a component

What should the reader see at once? Two documents that share the same space fit in one tab group. To keep a document and its inspector visible together, put them in a split pane.

| Task | Component | Start with |
| --- | --- | --- |
| Create the workspace | [Frame](../guides/theme-layout.md) | Created at startup. Put the main view in `center` |
| Switch between documents | [TabbedPane](tabs.md) | `state.contexts`, `state.activeContextId` |
| Place resizable views side by side | [SplitPane](layout.md) | `state.panes` and `pane:<id>` roles |
| Dock tools along an edge | [DockArea, Instruments, Palettes](layout.md) | `position` and `slots` |
| Build a menu bar | `TopBar` and `MenuBar` | Put the bar in `top` and the menu in the bar |
| Connect an editor to a document | `EditorShell` | A child in the `editor` role |
| Embed a plugin's interface | [ExternalPluginHost](../guides/plugins.md) | `state.target`, `state.runtimeProfile` |
| Show and select HTML objects | [HtmlSurface](../guides/poster.md) | `state.documentHtml` and `data-ym-node-id` |
| Edit attributes of a selection | [HtmlSelectionInspector](../guides/poster.md) | `state.surfaceTarget`, `state.attributeControls` |
| Select items, expand nodes or edit cells | [List, Tree, Table](collections.md) | `items`, `nodes`, or `rows` and `columns` |
| Choose a number | [Slider](../guides/components.md) | `min`, `max`, `step`, `value` |
| Show progress | [ProgressBar](../guides/themes.md) | `value` or `indeterminate: true` |
| Pick a color | `ColorPicker` | `value`, `alpha`, `label` |
| Accept local files | [FileDropZone](../guides/drag-and-drop.md) | `accept`, `multiple`, `maxSizeBytes` |
| Drag markup | `HtmlSnippet` | `label`, `html`, `text` |
| Reorder cards | `HorizontalDndStrip` and `HorizontalDndItem` | [Drag and drop rules](../guides/custom-dnd.md) |
| Ask for confirmation | `ModalDialog` | A title, message and actions |

## Read a component description

`component` selects a class. `role` tells its parent where to put it. `state` supplies the initial values. `runtime` gives it a bus address. Two instances of `Slider` can have different addresses for brightness and zoom.

Replace the startup code in the [notebook](../getting-started.md) with this block.

```js
const progress = {
    component: "ProgressBar",
    role: "center",
    state: {min: 0, max: 10, value: 7}
};
const {frame} = await Yoomount.app.startYoomountApp({layout: {children: [progress]}});
const [indicator] = frame.getChildComponents();
indicator.setValue(8);
```

The indicator now reads 80%. The [custom theme](../../../examples/custom-theme/README.en.md) gives the same component a different appearance.
