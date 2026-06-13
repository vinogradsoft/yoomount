# Template contract

This document defines the stable wiring markers that custom component templates
must preserve. It is meant for replacing the current HTML/CSS without changing
runtime behavior.

CSS classes, wrapper nesting, tag names, spacing, icons, and visual layout are
presentation details unless a component explicitly reads them. The contract is
the semantic wiring below.

The repository includes a built-in `studio` template pack under
`src/themes/studio`. Runtime config can select it with
`theme.templatePack: "studio"`; the pack still expands to normal
`RoleTemplate` descriptors and follows this contract.

Application code can reach the same theming surface through the public
`Yoomount.theme` namespace: `ThemeManager`, `createRoleTemplate`,
`createDataRoleTemplate`, runtime theme diagnostics, the built-in pack
resolver, and the studio pack descriptors are exported there for
initialization-time template replacement.
Theme helpers are intentionally not exported from `Yoomount.components`; the
component namespace stays focused on component classes and runtime contracts.

## Marker kinds

### `data-ym-role`

`data-ym-role` names a DOM role inside a component template.

It is used for:
- child projection through `RoleTemplate.roles`
- component event delegation
- local rendering targets such as label, icon, close button, or content host
- DnD role fallback when `data-dnd-role` is absent
- popup/menu hit testing

Role names are component-local. A role named `default` or `items` in one
component does not mean the same role in another component.

### `data-dnd-draggable`

`data-dnd-draggable` enables native drag listeners on the component root element.

The drag format and permission logic still come from the component's
`DraggableProgram`; the marker is only DOM wiring.

### `data-dnd-draghandle`

`data-dnd-draghandle` marks an optional handle inside a draggable root.

If it exists, `DragEngine` uses it to gate drag start behavior. If it is omitted,
the draggable root itself remains the drag surface.
Decoration inside the handle is also part of the handle. Handles inside child
component roots do not become handles of the parent component.

### `data-dnd-no-drag`

`data-dnd-no-drag` marks an interaction subtree that must not start platform
DnD. It is intended for nested controls and opaque external plugin roots such as
React, Monaco, React Flow, canvas or iframe-like widgets. Component shell DnD
can still live outside this subtree through the owner component root or an
explicit `data-dnd-draghandle`.

### `data-dnd-dropzone`

`data-dnd-dropzone="name"` selects the drop-zone program through
`component.getDropZoneProgram(name)`.

The value must be a non-empty program name. Changing this value is a component
contract change, not a visual refactor.
Template authors can compare these names with
`component.getDndCapabilityDeclarations()` / `container.getDropZoneProgramNames()`
or run `createDndTemplateDiagnostics(component)` in runtime diagnostics.

### `data-dnd-role`

`data-dnd-role="role"` declares the component child role used for DnD indexes
and `dropCondition/drop` arguments.

If it is omitted, `DragEngine` falls back to the same element's `data-ym-role`.

## Global rules

Custom templates may:
- change CSS classes
- change tag names
- add visual wrappers
- move role elements deeper in the component subtree
- restyle controls and slots

Custom templates must not:
- remove required `data-ym-role` markers
- rename role markers without changing the component contract
- rename `data-dnd-dropzone` program names without changing the component API
- change `data-dnd-role` values when component child roles stay the same
- put a parent's DnD markers inside a child component's root subtree
- rely on raw DOM child indexes as component indexes

Only `RoleTemplate.roles` should define where children are projected. A DOM
wrapper is not a component role until the template maps a role to it.

## Current component markers

### Frame

Required roles:
- `frame-root`
- `frame-top`
- `frame-left`
- `frame-center`
- `frame-right`
- `frame-bottom`

Child projection roles:
- `top -> [data-ym-role="frame-top"]`
- `left -> [data-ym-role="frame-left"]`
- `center -> [data-ym-role="frame-center"]`
- `right -> [data-ym-role="frame-right"]`
- `bottom -> [data-ym-role="frame-bottom"]`

`frame-middle-row` is currently present in HTML, but is not a component
projection role.

DnD markers:
- none

Side component ordering is owned by `DockArea`, not by `Frame`. `Frame.left` and
`Frame.right` are projection areas where a `DockArea` can be mounted.

### DockArea

Required roles:
- `dock-area-root`
- `dock-area-items`

Child projection role:
- `items -> [data-ym-role="dock-area-items"]`

DnD markers:
- `dock-area-items` carries `data-dnd-dropzone="items"`
- `dock-area-items` carries `data-dnd-role="items"`

`DockArea` accepts movable dock items such as `Palettes` and `Instruments`. It
reorders items inside one side strip and transfers them between left/right dock
areas. Empty `dock-area-items` remains a small drop lane so a dock item can be
returned to an empty side without restoring the old fixed Frame-side width.

Panel movability is component policy, not template policy. A panel instance can
disable this through its state/API, for example `setDockItemMovable(false)` or
`state.dockItemMovable: false` in a component-specific config. Legacy
`state.framePanelMovable: false` may be read by existing built-ins, but new
templates and components should not model dock movement as Frame ownership.

Frame root may expose operation-notice rendering hooks:
- class `blue-rotate` starts the current studio gradient animation
- `data-ym-state-operation-notice="true"` marks an active frame-level notice
- `--bg-main-accent` stores the current notice accent color

These hooks are owned by `FrameUI`. Product code should use `Frame` API
(`beginOperationNotice`, `endOperationNotice`, `clearOperationNotices`) instead
of mutating frame DOM directly.

### TopBar

Required roles:
- `top-bar-root`

### MenuBar

Required roles:
- `menu-bar-root`

Runtime event delegation expects direct or nested menu-bar items with:
- `menu-bar-item-root`

### MenuBarItem

Required roles:
- `menu-bar-item-root`
- `menu-bar-item-title`

`menu-bar-item-root` is also used by menu-bar click/hover delegation and
menu-popup hit testing.

### PopUpMenu

Required roles:
- `popup-menu-root`

Popup/menu managers use `popup-menu-root` to detect whether pointer events are
inside an open popup chain.

### MenuItem

Required roles:
- `menu-item-root`
- `menu-item-icon`
- `menu-item-title`
- `menu-item-info`

Child projection roles:
- `icon -> [data-ym-role="menu-item-icon"]`
- `label -> [data-ym-role="menu-item-title"]`
- `info -> [data-ym-role="menu-item-info"]`

`menu-item-root` is used by popup hover/click delegation and outside-click
detection.

### Palettes

Required roles:
- `panel-root`
- `panel-drag-handle`
- `panel-slots`
- `panel-resize-handle`
- `panel-expand-trigger`
- `panel-collapse-trigger`
- `panel-minimize-trigger`

Child projection role:
- `default -> [data-ym-role="panel-slots"]`

DnD markers:
- `panel-root` carries `data-dnd-draggable`
- `panel-drag-handle` carries `data-dnd-draghandle="dock-item"`
- `panel-slots` carries `data-dnd-dropzone="slots"`
- `panel-slots` carries `data-dnd-role="default"`

`panel-resize-handle` is reserved for panel-level width resize interaction. The
gesture is rendering interaction, while the resulting width lives on the panel
model/config.

Selection event delegation expects hosted slots to expose:
- `slot-root`
- `slot-icon`

### Instruments

Required roles:
- `panel-root`
- `panel-drag-handle`
- `panel-slots`

Child projection role:
- `default -> [data-ym-role="panel-slots"]`

DnD markers:
- `panel-root` carries `data-dnd-draggable`
- `panel-drag-handle` carries `data-dnd-draghandle="dock-item"`

Like `Palettes`, `Instruments` can be a movable dock item or a fixed panel
depending on instance policy (`state.framePanelMovable: false` or equivalent
component API).

Tool click delegation expects tools to expose:
- `tool-root`

For plugin items, `tool-root` click requests item selection. For command items,
the same role requests the configured free-command; templates should not encode
that choice in DOM structure.

### Slot

Required roles:
- `slot-root`
- `slot-icon`
- `slot-head`
- `slot-title`
- `slot-content`
- `slot-resize-handle`

Child projection roles:
- `head -> [data-ym-role="slot-head"]`
- `control -> [data-ym-role="slot-content"]`

DnD markers:
- root carries `data-dnd-draggable`
- default studio template keeps `data-dnd-draghandle` on `slot-icon`

`slot-resize-handle` is reserved for slot-level resize interaction. Templates
must keep the marker and should keep it pointer-accessible. The built-in Slot UI
uses it for local vertical resize; the gesture is rendering interaction, while
the resulting size lives on the slot model/config.

Slot drag should not make arbitrary `slot-content` a handle: nested plugin
content may contain its own draggable components, browser-native drag exports,
inputs, editors, or iframes. Use an explicit handle when the slot itself should
be movable.

The built-in slot viewport is not the scrolling owner for plugin content. If a
nested plugin needs scrolling, responsive rearrangement, or its own viewport, it
should provide that behavior inside `slot-content` with its own markup/CSS.

### SplitPane

Required roles:
- `split-pane-root`
- `split-pane-divider`
- `split-pane-pane`

Child projection roles:
- `pane:<id> -> [data-ym-role="split-pane-pane"][data-ym-pane-id="<id>"]`

The default two-pane layout uses pane ids `start` and `end`, so `start` and
`end` are accepted by the root component API as default pane ids. Saved layout
config should use explicit `pane:<id>` child roles.

`split-pane-pane` and `split-pane-divider` are generated from the component pane
descriptors. Templates must provide `split-pane-root`; the built-in UI owns the
dynamic pane/divider structure so changing pane count does not require replacing
the whole component subtree. `split-pane-divider` is reserved for split-pane
resize interaction. The live gesture is local rendering interaction; final pane
sizes live on the component state/config and are handled through the root
component API.

### Reference Collections

`List`, `Tree`, and `Table` share one template boundary: projected row/cell DOM
must keep stable role/id attributes for interaction routing, but selection,
updates, lookup, and guards belong to the root component API and model. Custom
templates may change layout and CSS as long as they preserve required roles;
developer code should use root helpers such as `has...()`, `canSelect...()`,
`is...Selected()`, `get...DescriptorById()`, and `getSelected...Descriptor()`
instead of deriving state from DOM position.

### List

Required roles:
- `list-root`
- `list-items`

Child projection roles:
- `items -> [data-ym-role="list-items"]`

`List` owns item state in `ListModel`, while rendered list rows are UI
projection, not child components by default. Templates must keep `list-root` and
`list-items`; generated row markup uses `data-ym-role="list-item"` and stable
`data-ym-list-item-id` attributes for interaction routing.

`List.state.displayMode` accepts `list` and `dropdown`. The dropdown trigger is
UI projection too. The default template provides `data-ym-role="list-trigger"`;
custom templates may omit it, in which case `ListUI` creates the trigger before
`list-items`.

Custom item renderers may render controls such as checkboxes or inputs. Those
controls should update list state through the renderer context/root API, not by
making row DOM the canonical state owner.

### ColorPicker

Required roles:
- `color-picker-root`
- `color-picker-input`
- `color-picker-alpha-input`
- `color-picker-alpha-value`
- `color-picker-preview`
- `color-picker-value`

Optional rendering roles:
- `color-picker-label`
- `color-picker-control-row`
- `color-picker-alpha-row`

`ColorPicker` owns `value`, `alpha`, `label` and `disabled` in
`ColorPickerModel`. The native `input[type=color]`, alpha range input, preview
swatch and text output are UI projection. `value` is canonical normalized hex
`#rrggbb`; `alpha` is canonical opacity in the `0..1` range. Custom templates
must keep `data-ym-role="color-picker-input"` and
`data-ym-role="color-picker-alpha-input"` for user interaction and should route
changes through `requestSetValue(value)`, `requestSetAlpha(alpha)` or
`requestSetState(patch)`.

### Slider

Required roles:
- `slider-root`
- `slider-input`
- `slider-value`

Optional rendering roles:
- `slider-label`
- `slider-control-row`

`Slider` owns `min`, `max`, `step`, `value`, `label` and `disabled` in
`SliderModel`. The native `input[type=range]` is UI projection and must be
addressed through `data-ym-role="slider-input"`; custom templates may wrap it
freely, but value changes should call root API/command paths such as
`requestSetValue(value)` / `requestSetState(patch)` instead of mutating DOM as
canonical state.

### ProgressBar

Required roles:
- `progress-bar-root`
- `progress-bar-track`
- `progress-bar-value`
- `progress-bar-label`

`ProgressBar` owns `min`, `max`, `value`, `label` and `indeterminate` in
`ProgressBarModel`. The filled bar is UI projection only. Determinate updates
use `requestSetValue(value)`; long-running unknown progress can use
`requestSetIndeterminate(true)`. Range, label and mixed updates use
`requestSetState(patch)`.

### Tree

Required roles:
- `tree-root`
- `tree-nodes`

Child projection roles:
- `nodes -> [data-ym-role="tree-nodes"]`

`Tree` owns hierarchical node state in `TreeModel`. Rendered rows are UI
projection, not child MVC components by default. Templates must keep
`tree-root` and `tree-nodes`; generated row markup uses
`data-ym-role="tree-node"` and stable `data-ym-tree-node-id` attributes for
interaction routing.

Custom node renderers may render controls such as checkboxes, badges or inline
inputs. Those controls should update tree state through the renderer context/root
API, not by making row DOM the canonical state owner. Expanding/collapsing and
selection use node ids, so template changes should not affect component
semantics.

### Table

Required roles:
- `table-root`
- `table-viewport`
- `table-grid`
- `table-head`
- `table-body`

Optional rendering roles:
- `table-colgroup`

Child projection roles:
- `head -> [data-ym-role="table-head"]`
- `body -> [data-ym-role="table-body"]`

`Table` owns columns, rows and cell values in `TableModel`. Header/body DOM and
cells are UI projection, not child MVC components by default. Templates must keep
the required table roles; generated markup uses `data-ym-role="table-cell"` plus
stable `data-ym-table-row-id` and `data-ym-table-column-id` attributes for
interaction routing.

When `table-colgroup` is present, `TableUI` keeps it synchronized with column
descriptors and uses it to make column widths deterministic across browsers. If
a custom template omits it, `TableUI` creates a direct `colgroup` child under
`table-grid`.

Custom cell renderers may render controls such as checkboxes, inputs or
project-specific badges. Those controls should update table state through the
renderer context/root API, usually `updateCell(value)`, not by making cell DOM
the canonical state owner. Selection uses `{rowId, columnId}` so layout/CSS
changes do not affect command/replay semantics.

Default inline editing is also UI projection. `TableUI` marks the edited cell
with `data-ym-state-editing="true"` and renders
`data-ym-role="table-cell-editor"` / `table-cell-editor-input` inside the cell.
Committing the editor calls the same root update path as renderer controls:
`commitCellEdit(value)` -> `requestUpdateCell()` -> `TABLE_UPDATE_CELL`.
Custom editors may replace the default input through `setCellEditor()` without
owning canonical cell state.

### HtmlSurface

Required roles:
- `html-surface-root`
- `html-surface-frame`
- `html-surface-overlay`
- `html-surface-selection`

Interaction roles:
- `frame -> [data-ym-role="html-surface-frame"]`
- `overlay -> [data-ym-role="html-surface-overlay"]`
- `selection -> [data-ym-role="html-surface-selection"]`

`HtmlSurface` owns `documentHtml`, `selectedNodeId`, `viewportId` and
`resourceUri` in its model. `allowScripts` controls the iframe sandbox: by
default scripts inside `documentHtml` are blocked and the iframe keeps
`sandbox="allow-same-origin"`; trusted previews may set `allowScripts: true` to
render with `sandbox="allow-same-origin allow-scripts"`. The iframe document and
selection rectangle are UI projection, not component children and not domain
state. Template replacement may change wrappers and visual treatment, but must
keep the iframe and overlay markers so UI click handling can translate DOM
selection into semantic runtime messages.

HTML nodes inside the iframe are identified by stable `data-ym-node-id`
attributes. Pointer/click handling stays local to the UI; the root component
sends `HTML_SURFACE_SELECT_NODE`, `HTML_SURFACE_CLEAR_SELECTION` and
`HTML_SURFACE_PATCH_NODE_ATTRIBUTES`. Attribute patching must go through
`patchNodeAttributes()` / `requestPatchNodeAttributes()` so settings panels do
not mutate iframe DOM directly; `data-ym-node-id` is not patchable because it is
the stable node identity. The root publishes `HTML_SURFACE_SELECTION_CHANGED`
when selection state actually changes or when the selected node descriptor is
updated by an attribute patch.
`getNodeDescriptorById()` and `getSelectedNodeDescriptor()` expose the selected
node as data (`nodeId`, `tagName`, `attributes`, `textContent`, `parentNodeId`,
`path`) so inspector/settings components do not need to read iframe DOM.

### HtmlSelectionInspector

Required roles:
- `html-selection-inspector-root`
- `html-selection-inspector-empty`
- `html-selection-inspector-content`
- `html-selection-inspector-summary`
- `html-selection-inspector-patch`
- `html-selection-inspector-attribute-controls`
- `html-selection-inspector-apply`
- `html-selection-inspector-fields`

Interaction roles:
- `empty -> [data-ym-role="html-selection-inspector-empty"]`
- `content -> [data-ym-role="html-selection-inspector-content"]`
- `summary -> [data-ym-role="html-selection-inspector-summary"]`
- `patch -> [data-ym-role="html-selection-inspector-patch"]`
- `attributeControls -> [data-ym-role="html-selection-inspector-attribute-controls"]`
- `apply -> [data-ym-role="html-selection-inspector-apply"]`
- `fields -> [data-ym-role="html-selection-inspector-fields"]`

`HtmlSelectionInspector` is a generic view of `HtmlSurface` selection fact
meta. It renders the last selection descriptor from
`HTML_SURFACE_SELECTION_CHANGED`; it must not read iframe DOM directly. If its
state has `surfaceTarget`, its patch control sends
`HTML_SURFACE_PATCH_NODE_ATTRIBUTES` to that target through runtime messages
instead of mutating the selected iframe node itself. Dynamic attribute inputs
inside `attributeControls` use
`data-ym-role="html-selection-inspector-attribute-value"` and
`data-ym-attribute-name`.

### ModalDialog

Required roles:
- `modal-root`
- `modal-backdrop`
- `modal-surface`
- `modal-title`
- `modal-close-trigger`
- `modal-message`
- `modal-content`
- `modal-footer`
- `modal-actions`

Child projection roles:
- `content -> [data-ym-role="modal-content"]`
- `actions -> [data-ym-role="modal-actions"]`
- `footer -> [data-ym-role="modal-footer"]`

`ModalDialog` owns title, message, variant, size and action descriptors in its
model. The open/close state is the component visibility state exposed through
the root API. Settings panels, error views and confirmation content should be
placed through `modal-content` as nested components or rendered content; custom
templates must not make arbitrary dialog body DOM the canonical state owner.
When `state.activeContentId` is set, the controller selects which nested
`content` component is visible; templates only provide the `modal-content`
projection target and must not hard-code this choice in DOM structure.

`modal-backdrop`, `modal-close-trigger` and `modal-actions` are interaction
wiring markers. The UI may change positioning and visual treatment, but these
markers stay stable so close-on-backdrop, close-on-escape, close button and
action dispatch keep working after a template replacement.

### Tool

Required roles:
- `tool-root`
- `tool-icon`

### IconButton and BasicButton

Required roles:
- `icon-button-root`

### TabbedPane

Required roles:
- `tabs-container`
- `workspace-container`

Child projection roles:
- `tabContainer -> [data-ym-role="tabs-container"]`
- `editor -> [data-ym-role="workspace-container"]`

### EditorShell

Required roles:
- `editor-shell-root`
- `editor-shell-content`

Child projection roles:
- `editor -> [data-ym-role="editor-shell-content"]`
- `content -> [data-ym-role="editor-shell-content"]`

### TabContainer

Required roles:
- `tabs-list`
- `tabs-overflow-space`
- `tabs-header-controls`

Child projection roles:
- `tabs -> [data-ym-role="tabs-list"]`
- `tabHeaderControls -> [data-ym-role="tabs-header-controls"]`

DnD markers:
- `tabs-list` carries `data-dnd-dropzone="tabs"`
- `tabs-list` carries `data-dnd-role="tabs"`

`TabOverflowController` creates `tabs-overflow-trigger` dynamically inside
`tabs-overflow-space`; custom templates must keep the host role.

Runtime notes:
- tab DOM ids are component ids, not public context ids
- `TabContainerUI` writes `data-ym-context-id` to each `tab-root`; tab click,
  overflow and DnD code use that scoped marker instead of global DOM id lookup

### Tab

Required roles:
- `tab-root`
- `tab-icon`
- `tab-title`
- `tab-close-trigger`

`tab-close-trigger` visibility is driven by effective closability: the tab's own
`closable` flag plus the owning `TabbedPane` close policy. Templates should keep
the trigger role even when the current pane hides it.

DnD markers:
- root carries `data-dnd-draggable`
- current default template has `data-dnd-draghandle` on the tab content wrapper

### HorizontalDndStrip

Required roles:
- `horizontal-dnd-strip-root`
- `horizontal-dnd-strip-items`

Child projection role:
- `items -> [data-ym-role="horizontal-dnd-strip-items"]`

DnD markers:
- `horizontal-dnd-strip-items` carries `data-dnd-dropzone="items"`
- `horizontal-dnd-strip-items` carries `data-dnd-role="items"`

### HorizontalDndItem

Required roles:
- `horizontal-dnd-item-root`
- `horizontal-dnd-item-label`

Child projection role:
- `label -> [data-ym-role="horizontal-dnd-item-label"]`

DnD markers:
- root carries `data-dnd-draggable`

### HtmlSnippet

Required roles:
- `html-snippet-root`
- `html-snippet-icon`
- `html-snippet-label`
- `html-snippet-description`
- `html-snippet-code`

Child projection roles:
- `label -> [data-ym-role="html-snippet-label"]`
- `description -> [data-ym-role="html-snippet-description"]`
- `code -> [data-ym-role="html-snippet-code"]`

DnD markers:
- root carries `data-dnd-draggable`

`HtmlSnippet` is a small draggable palette item for snippet-like data. Template
markup shows only a safe preview; it must not render the configured snippet HTML
as live DOM. The drag payload is produced by `HtmlSnippetDraggableProgram` as
browser-native `text/html` and `text/plain`, so editors, iframes and external
drop targets can consume it without depending on component tree internals. It
does not use the platform ghost mode: the snippet stays mounted while native
targets consume the browser `DataTransfer`. Unless state explicitly provides
`text`, `text/plain` falls back to the configured HTML source.

### FileDropZone

Required roles:
- `file-drop-zone-root`
- `file-drop-zone-surface`
- `file-drop-zone-input`
- `file-drop-zone-body`
- `file-drop-zone-title`
- `file-drop-zone-trigger`
- `file-drop-zone-status`
- `file-drop-zone-files`

Child projection role:
- `surface -> [data-ym-role="file-drop-zone-surface"]`
- `input -> [data-ym-role="file-drop-zone-input"]`
- `files -> [data-ym-role="file-drop-zone-files"]`

DnD markers:
- `file-drop-zone-surface` carries `data-dnd-dropzone="files"`
- `file-drop-zone-surface` carries `data-dnd-role="files"`

The hidden input is a keyboard/click fallback for browser file selection. The
surface accepts native file payloads (`native:files`) through the platform DnD
engine; templates must keep the DnD markers on the owner component surface, not
inside projected child content.

### ExternalPluginHost

Required roles:
- `external-plugin-host`
- `external-plugin-content`

Child projection role:
- `content -> [data-ym-role="external-plugin-content"]`

External plugin wrappers may render any internal HTML inside
`external-plugin-content`, but the host/content markers stay platform-owned.
Mounted plugins should use `ExternalPluginHost` lifecycle context
`context.element` as their DOM root and `context.sendMessage()` for outgoing bus
messages. The recommended public base class for React/Vue/Monaco wrappers is
`Yoomount.bus.DomBoundExternalPlugin`: implement `onMount`, `onUnmount` and
`onLayout` there instead of reaching into the host component tree. Template
authors may change wrappers and CSS, but must keep `external-plugin-content` as
the clipping/projection role. The content role must carry `data-dnd-no-drag` so
platform DnD treats external plugin DOM as an opaque interaction zone by
default.

DOM-bound plugins must treat `onEventListeners` / `offEventListeners` as real
DOM mount and unmount boundaries. Tab, split, panel or template changes may
remove and later restore the host element without terminating the external
runtime. Plugins that cache DOM-bound objects such as Monaco editors should
release those objects in `offEventListeners` and recreate them from the fresh
`context.element` in `onEventListeners`. Plugins may also implement
`componentLayoutChanged(event, context)` for resize/reorder relayout without a
full remount.

`ExternalPluginHost.state.hiddenBindingMode = "keep-bound"` is the explicit
keep-DOM hide mode for heavy DOM-bound plugins. In this mode host visibility
does not detach the hosted plugin: the plugin receives component
visible/hidden lifecycle, but `terminate` and `offEventListeners` are reserved
for real plugin detach or DOM removal. The default mode is `"detach"`, which
keeps lazy hidden hosts cheap.

## Replacement flow

When replacing a template:

1. Keep the required roles for that component.
2. Keep child projection roles or update the component's `RoleTemplate.roles`
   deliberately.
3. Keep DnD markers on the owner component's own DOM, not inside child roots.
4. Verify DOM behavior through tests/smoke, not by matching old wrappers.
5. Do not preserve old CSS classes unless the new CSS actually needs them.

### Programmatic initialization

Use `Yoomount.theme` before constructing the affected components:

```js
const slotTemplate = Yoomount.theme.createRoleTemplate({
    html: `
        <article class="my-slot" data-ym-role="slot-root" data-dnd-draggable>
            <div data-ym-role="slot-icon" data-dnd-draghandle="slot"></div>
            <header data-ym-role="slot-head">
                <strong data-ym-role="slot-title"></strong>
            </header>
            <main data-ym-role="slot-content"></main>
            <button type="button" data-ym-role="slot-resize-handle"></button>
        </article>
    `,
    roles: {
        head: '[data-ym-role="slot-head"]',
        control: '[data-ym-role="slot-content"]'
    },
    defaultRole: "control",
    requiredRoles: [
        "slot-root",
        "slot-icon",
        "slot-head",
        "slot-title",
        "slot-content",
        "slot-resize-handle"
    ]
});

Yoomount.theme.ThemeManager.getInstance().setTemplate("Slot", slotTemplate);
```

When the application already has a runtime JSON object, use the same public
namespace instead of manually normalizing and calling `ThemeManager.setTheme()`:

```js
Yoomount.theme.applyRuntimeThemeConfig(runtimeJson);
```

The template key is the component type name. This replacement applies to new
instances created after registration. Existing runtime rebuild APIs are separate
component behavior and should not be used as the normal theme-loading path.

### Runtime config initialization

The same replacement can be declared in JSON:

```json
{
  "theme": {
    "templatePack": "studio",
    "templates": {
      "Slot": {
        "html": "<article class=\"my-slot\" data-ym-role=\"slot-root\" data-dnd-draggable><div data-ym-role=\"slot-icon\" data-dnd-draghandle=\"slot\"></div><header data-ym-role=\"slot-head\"><strong data-ym-role=\"slot-title\"></strong></header><main data-ym-role=\"slot-content\"></main><button type=\"button\" data-ym-role=\"slot-resize-handle\"></button></article>",
        "roles": {
          "head": "[data-ym-role=\"slot-head\"]",
          "control": "[data-ym-role=\"slot-content\"]"
        },
        "defaultRole": "control",
        "requiredRoles": [
          "slot-root",
          "slot-icon",
          "slot-head",
          "slot-title",
          "slot-content",
          "slot-resize-handle"
        ]
      }
    }
  }
}
```

`templatePack` is expanded first; explicit `theme.templates` entries override
the pack. Omit `theme.templates` when programmatic initialization should stay in
effect. Declare `theme.templates: {}` only when the app intentionally clears all
previous template registrations.

`Yoomount.theme.applyRuntimeThemeConfig(config)` applies this JSON contract to
the global `ThemeManager` before components are created. It returns `false` when
the config has no declared theme section, so previously registered templates stay
untouched in that case.

### Validation

`Yoomount.theme.diagnoseRuntimeThemeConfig(config)` validates descriptors before
bootstrap. It checks non-empty HTML, selector validity, and required role
presence when a DOM parser is available. A descriptor that moves a child host
must update `roles`; a descriptor that only restyles wrappers should keep roles
unchanged.
