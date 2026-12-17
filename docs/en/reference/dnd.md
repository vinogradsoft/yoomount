# Drag and drop methods and states

For a first component, build the [slide strip](../guides/custom-dnd.md). Use this reference to find the method for a particular moment in a drag.

## Lifecycle

| Moment | Yoomount calls | What to do |
| --- | --- | --- |
| A drag begins | `dragCondition` | Decide if the user may pick up the item |
| The item can move | `createGhost` | Create a temporary representation inside the editor |
| Pointer over a compatible zone | `dropCondition` | Check the proposed container, role and position |
| Position allowed | `insertGhost` | Show a clone, insertion line or future panel edge |
| Position rejected | `insertProhibitedFeedback` | Highlight the rejection and explain it |
| Pointer leaves or position becomes valid | `removeProhibitedFeedback` | Clear the rejection indicator |
| Preview no longer needed | `removeGhostFeedback` | Remove extra markup and temporary attributes |
| Release at a valid position | `dropCondition` → `prepareDrop` → cleanup → `drop` | Check again, measure the ghost and apply the model change |
| Completion or cancellation | `dragend` | Clean up temporary source state |

Checks and feedback can run repeatedly. Make cleanup safe even if the feedback has already gone. On cancellation the engine returns the source element to its original place. A successful `drop` can trigger `dragend` during insertion. That callback alone cannot tell you whether the order changed.

## Source · DraggableProgram

Subclass `Yoomount.components.DraggableProgram` and pass an instance to `item.setDraggableProgram(program)`. For a move inside the component tree use a `Container` subclass with a parent, a role and a position in that role. Mark the root with `data-dnd-draggable`.

| Method | Purpose |
| --- | --- |
| `constructor(name)` | Pass a non-empty transfer format name through `super(name)` |
| `dragCondition(root, item)` | Return `true` to allow a drag. The base implementation returns `false` |
| `getDataTransferFormats(item)` | Additional browser formats such as `["text/plain", "text/html"]`. The engine also uses the program name |
| `convertFormat(item, format)` | Data for a format. Return a string for text or HTML, or `null` to skip a format |
| `dragImage(item, format, setDragImage)` | Customize the image shown at the pointer by the browser |
| `usesPlatformGhost(item)` | Defaults to `true`. For export to an external editor return `false` to leave the component in place |
| `createGhost(item)` | Return an object of DOM elements such as `{default: node, draggable: node}`. Role keys can represent multiple parts |
| `dragend(item)` | Finish source cleanup |

The pointer image and the preview at the insertion point are independent. The engine removes `draggable` from the ghost, disables pointer events and sets `aria-hidden="true"`. Make a clone with buttons or inputs `inert` as well. Remove duplicate IDs from cloned markup.

[HtmlSnippetDraggableProgram](../../../src/dnd/HtmlSnippetDraggableProgram.js) exports text and HTML while leaving the original in place. The [tab program](../../../src/dnd/TabDraggableProgram.js) uses a separate ghost key for `tabs`.

## Target · DropZoneProgram

Subclass `Yoomount.components.DropZoneProgram`. Calling `container.setDropZoneProgram("items", program)` connects it to the nested element marked `data-dnd-dropzone="items"`. Use `data-dnd-role` to pick the child group. A container can have several named zones.

`super(threshold, direction)` defaults to `0.3` and `"vertical"`. Use `"horizontal"` for a row. The threshold is a fraction of the element size from 0 to 1. You can use `getThreshold()`, `setThreshold(value)`, `getDirection()` and `setDirection(value)`. Set these before installing the program.

Return a non-empty array of component names from `getAcceptable()`. When `item.getName()` is absent the zone stays out of position selection. To explain a rejection for a compatible type, reject a particular position in `dropCondition`.

### Component movement arguments

Zone methods share these first seven positional arguments.

| Argument | Meaning |
| --- | --- |
| `item` | Dragged component instance |
| `from` | Parent at the start of the drag |
| `oldIndex` | Zero-based index in the original role |
| `oldRole` | Original role |
| `to` | Receiving zone's owner |
| `newIndex` | Model insertion index after excluding the dragged item |
| `newRole` | Child role in the receiving zone |

The arguments below come **after** those seven.

| Method | Additional arguments | Result |
| --- | --- | --- |
| `dropCondition` | `context, event` | Decide if the drop is valid. Leave the model and DOM untouched |
| `insertGhost` | `ghost, targetIndexHtml, context, event` | The base method inserts `ghost.draggable` through the component UI |
| `removeGhostFeedback` | `ghost, context` | Clear your feedback. The engine removes the clone |
| `insertProhibitedFeedback` | `ghost, targetIndexHtml, context, event` | The base implementation marks the zone as rejected |
| `removeProhibitedFeedback` | `ghost, targetIndexHtml, context, event` | Clear rejection and the rejected index |
| `prepareDrop` | `ghost, context, event` | Measure the clone before its removal. Its return value does not decide acceptance |
| `drop` | `context, event` | Return `true` synchronously when the operation succeeds |

`context.dropzoneElement` points to the zone's DOM node. With a ghost it is also available as `ghost.dropzoneElement`. Use `targetIndexHtml` solely to position the clone in the DOM. It can differ from the model's `newIndex`.

In the [two-parent example](../guides/dnd-conversion.md) the drop program compares `from` and `to`. Inside one list it moves the same instance. For an incoming film, the receiving parent reads selected fields from `item.getModel()` and inserts a new component at `newIndex`.

Declare arguments explicitly for pointer coordinates. For example, `dropCondition(item, from, oldIndex, oldRole, to, newIndex, newRole, context, event)` lets you read `event?.clientX`. For `dropCondition`, `insertGhost`, `prepareDrop` and `drop` the engine checks the declared argument count. Rest parameters or a default value for `context` can prevent delivery of trailing arguments.

At the original position you may see a preview even if `dropCondition` rejects a same-index move. The engine checks again before `drop`. See [TabContainerDropZone](../../../src/dnd/TabContainerDropZone.js) for measuring a ghost and [TabbedPaneSplitDropZone](../../../src/dnd/TabbedPaneSplitDropZone.js) for highlighting a panel edge.

## Select states in CSS

| Selector | When it matches |
| --- | --- |
| `html[data-ym-dnd-current-draggable="Slide"]` | The editor is dragging a component named `Slide` |
| `[data-ym-dnd-state="rejected"]` | The base zone shows a rejected position |
| `[data-ym-dnd-reject-index="0"]` | Insertion at the beginning is forbidden |
| `[data-preview]` | Custom marker added by the [slide demo](../../../examples/custom-dnd/programs.js) |

When overriding rejection methods, call the corresponding `super` methods to keep the standard attributes. Test a valid drag both before and after a rejection.

## Files from outside the page

Use `getAcceptable() { return ["native:files"]; }`. Files have no source container or insertion index. All five methods receive `payload, to, newRole, context`. All except `dropPayloadCondition` receive `event` as a fifth argument.

| Method | Responsibility |
| --- | --- |
| `dropPayloadCondition` | Check data on hover and before accepting |
| `insertPayloadFeedback` | Show that the user can drop files |
| `insertPayloadProhibitedFeedback` | Explain the rejection |
| `removePayloadFeedback` | Clear temporary feedback for either outcome |
| `dropPayload` | Process the files and return `true` on success |

On hover, the browser may reveal only the data types. Check `payload.files` and `payload.descriptors` again on release. For a command log, keep identifiers or file descriptors. The application needs separate access to the files themselves.

On the built-in [FileDropZone](../guides/drag-and-drop.md), read `zone.getDragState()` and `zone.getRejectReason()`. In CSS use `data-ym-state` and `data-ym-reject-reason` on its root.

| State | Transition |
| --- | --- |
| `idle` | Waiting for files. `clearDropPayloadFeedback()` returns here from `over` or `rejected` |
| `over` | `showDropPayloadFeedback(payload)` accepts a preliminary check on hover |
| `rejected` | `showDropPayloadRejected(payload)` shows a reason |
| `dropped` | `requestDropPayload(payload)` accepted files. Clearing feedback preserves the result |

See [FileDropZoneDropProgram](../../../src/dnd/FileDropZoneDropProgram.js) for the connection between these states and zone methods.

## Diagnose a drag or drop that never starts

After starting the [slide strip](../guides/custom-dnd.md), check the source and container separately.

```js
for (const component of [strip.getItems()[1], strip]) {
    console.table(component.getDndCapabilityDeclarations());
    const report = Yoomount.components.createDndTemplateDiagnostics(component);
    console.log(report.summary, report.issues);
}
```

For the slide expect `componentName: "Slide"` and `programName: "slide-card"`. For the strip look for `programName: "items"`, `accepts: ["Slide"]` and `direction: "horizontal"`. Diagnostics compare attributes with programs. They leave your drag and drop conditions to the live interaction.

- `DND_DRAGGABLE_PROGRAM_NOT_FOUND` means a marked root lacks a source program. Check `item.getDraggableProgram()` and its name.
- `DND_DRAGHANDLE_NAME_EMPTY` means the handle needs a name such as `data-dnd-draghandle="picture"`.
- For `DND_DROPZONE_PROGRAM_NOT_FOUND` compare `data-dnd-dropzone` with `container.getDropZoneProgramNames()`.
- For `DND_DROPZONE_ROLE_MISSING` supply `data-dnd-role` and check `container.getChildrenInRole(role)`.

If you change a program or markup **after** attaching the component, refresh the bindings with `component.getUI().installDndRuntime(component)`. The UI does this automatically during normal creation and insertion.

[Build a slide strip](../guides/custom-dnd.md) · [Template roles](templates.md) · [Browser API](api.md)
