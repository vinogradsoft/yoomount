# Drag and drop

Tabs and file drop zones come with drag support. To add drag behavior to your own component, try the [slide strip](custom-dnd.md). It shows how to pick up a card by its picture, protect the first position and cancel a move.

In the [festival planner](dnd-conversion.md), the drop location controls the result. Reorder movies in the catalog, or create a screening with its own start time and discussion option in the next column.

## Reorder tabs

Open the [notebook](../../../examples/basic-editor/README.en.md). Drag **Заметки** (Notes) by its title and drop it before **Черновик** (Draft). The contents should stay with the document. The group declares the `TABBED_PANE_MOVE_TAB` command in `runtime.transport.accept`.

To get the same order in code call `group.moveContext("notes", "draft", "before")` on the `TabbedPane` instance. Use tab IDs when saving the order. Array positions change on the first move.

## Accept files from disk

Open the [file demo](../../../examples/drag-and-drop/README.en.md). Drop two small Markdown files onto the target. Try an image next. The file picker follows the same rules.

```js
const files = {
    component: "FileDropZone",
    role: "center",
    state: {multiple: true, accept: [".txt", ".md"], maxSizeBytes: 1024 * 1024}
};
```

`multiple` allows several files and `maxSizeBytes` limits each file individually. Your application can handle `FILE_DROP_ZONE_FILES_DROPPED` and implement an upload if needed. The example keeps the files local.

## Keep the markers in a custom template

When replacing a template, distinguish the tab's drag handle from its close button.

| Attribute | Purpose |
| --- | --- |
| `data-dnd-draggable` | Root of a draggable component |
| `data-dnd-draghandle` | A named handle such as `picture`. Give it a non-empty value |
| `data-dnd-no-drag` | Area for clicking buttons or selecting text |
| `data-dnd-dropzone` | Name of the receiving program registered by `setDropZoneProgram` |
| `data-dnd-role` | Role of the children inside the drop zone |

## Change the behavior

`DraggableProgram` decides whether an item can be picked up. `DropZoneProgram` chooses a position and performs the insertion. As the pointer moves, the zone checks the candidate position and previews the result. Change the order in `drop`. On **Esc**, you only have to remove the feedback.

Files from disk use a separate set of methods. Compare the [file template](../../../src/themes/studio/html/file-drop-zone-container.html) with the [receiving program](../../../src/dnd/FileDropZoneDropProgram.js). The [DnD reference](../reference/dnd.md) covers both sets of methods and their arguments.
