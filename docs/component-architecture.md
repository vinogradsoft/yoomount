# Component Architecture

This file is normative for component design and refactoring in this repository.

## Logical unit model

A platform component is a logical unit that may consist of:
- a root `Component` or `Container`
- its `Model`
- its `UI`
- direct structural child components known by contract
- internal interaction helpers required for rendering or behavior
- optional attached UI objects such as menu or popup
- optional plugin/runtime support if that is part of the component contract

Responsibilities must be split by purpose, not only by technical layer.

## Architectural roles

Use this mental model:
- `Component` = logical unit
- `Container` = component that owns child composition
- `Model` = canonical state holder
- `UI` = projection layer
- shell/coordinator = composes subsystems and coordinates them
- helper/controller/manager = narrow internal structural or interaction support
- renderer = lightweight render helper for high-volume or snapshot rendering
- attached UI object = popup/menu/overlay/floating interaction object
- plugin = configurable participant in the runtime
- capability = declared ability exposed to other participants

Do not blur these roles without a strong reason.

## Root, model, and UI boundaries

### Root component

The root component owns the logical unit and may:
- own its model
- own direct mandatory structural parts
- expose the public API of the logical unit
- proxy selected APIs of direct mandatory parts when it improves usability
- coordinate direct known parts

The root must not:
- become a bag of convenience wrappers
- duplicate ownership already assigned to a child owner
- proxy methods only to preserve old call sites
- mutate deep internals through component boundaries
- become a transport endpoint by accident
- become a hidden replay/planning engine

### Model

The model is the canonical state holder.

The model should:
- hold the state that defines the component at a point in time
- expose stable getters/setters/update methods
- define the state shape expected by component and UI

The model should not:
- perform DOM work
- own rendering concerns
- orchestrate unrelated child components
- contain transport hacks for legacy flows

User-defined models are allowed, but they must preserve the contract expected by the component and UI.

### UI

UI is a projection layer, not only a DOM layer.

UI may:
- read component/model state
- update component DOM
- synchronize direct structural parts known by contract
- synchronize internal helpers/controllers needed for rendering or interaction

UI must not:
- become the owner of canonical domain state
- skip across component boundaries
- reach through a child into the child’s internal subtree
- replace missing domain ownership with DOM-side hacks

## Direct-knowledge rule

A parent component or UI may coordinate only:
- itself
- its own model
- its own DOM
- direct parts known by contract
- internal helpers it owns

It may not coordinate internals of child components beyond their declared public contract.

## Public composite parts vs internal structural parts

### Public composite parts

A component may own direct child components that are part of its public logical usefulness.

Examples:
- `TabbedPane -> TabContainer`
- `TabbedPane -> content host / editor host`
- `Slot -> plugin`

The root component may create such parts by default, expose them through public API, proxy selected APIs, and synchronize them with root state if the part is mandatory for the logical unit.

### Internal structural parts

A UI implementation may create and manage internal structural parts needed for rendering and interaction.

Examples:
- overflow button
- popup menu
- overflow controller
- lightweight internal helper components
- temporary structural wrappers required by the template

These parts must not become a second owner of domain state or bypass component boundaries.

## Construction rules

### Default models and default child components

A component or UI may create default models or default direct child components only when:
- the model/child is mandatory for the logical unit
- the component contract explicitly expects that part
- the created object follows the API the component/UI knows how to work with
- ownership remains explicit

### Public API and proxy methods

A root component may proxy to:
- its own model
- its direct mandatory child component
- an internal API that is part of the logical unit contract

Proxy only when it improves usability of the logical unit. Do not mirror internal shape mechanically.

### Developer-facing base APIs

This platform is meant to be extended by application and plugin developers, so
base component methods must not be removed only because current repository code
does not call them.

Keep base APIs when they help a developer build or wire a component without
reaching into internals:
- identity and serialization hooks, such as `getId()`, `setId()`,
  `getName()`, `setName()`, `getComponentConfigName()`,
  `setComponentConfigName()`
- hierarchy hooks shared by all components, such as `getParent()` and
  `setParent()`, plus ancestor helpers such as `getTopAncestor()`
- UI and visibility hooks, such as `setUI()`, `getUI()`, `getHtml()`,
  `setVisible()`, `isVisible()`. Visibility state is boolean; `setVisible()`
  returns whether the state changed.
- direct composition APIs on containers, such as `addTo()`, `insertChild()`,
  `removeComponent()`, `moveChildToRoleIndex()`, `getChildComponents()`,
  `getChildrenInRole()`, `getChildInRole()`, `hasChildrenInRole()`.
  Role helpers are direct-child helpers; they do not authorize walking through
  nested component internals.
- document lifecycle APIs, such as `insertToDocument()`,
  `removeFromDocument()`, `isDocumentInserted()`, and document listeners.
  Document insertion state is boolean; lifecycle mutators and listener
  registration/removal return operation status.
- DOM service APIs, such as `unmountFromDom()`, `mountToDom()`, and
  `isDomMounted()`, when a component needs temporary DOM-level interaction
  without changing logical ownership
- role and template APIs, such as `setRoleTemplate()` and role override methods
- initialization-time template replacement through `ThemeManager` template
  registration, when a platform user needs to replace a component template
  before components are created
- runtime contract APIs, such as `setRuntimeContract()`,
  `getRuntimeIdentity()`, `matchesRuntimeTarget()`, transport descriptors,
  and capability declarations
- direct runtime-target child lookup on containers, such as
  `getChildrenByRuntimeTarget()`, `getChildByRuntimeTarget()`, and
  `hasChildRuntimeTarget()`. These helpers only inspect direct children;
  `getChildByRuntimeTarget()` returns a component only when the target resolves
  to exactly one direct child, so pluginId-only repeated children stay explicit.
  Use `describeChildRuntimeTarget()` when author code needs to diagnose whether
  a target is `matched`, `missing`, `ambiguous`, or `invalid`.
- DnD program APIs, such as `setDraggableProgram()`,
  `getDraggableProgram()`, `setDropZoneProgram()`, and
  `getDropZoneProgram()`
- listener APIs for property and component events

Remove a base method only when it is clearly one of these:
- a duplicate of a stronger public API
- a leak of backing storage or implementation shape
- an internal lifecycle step that should be owned by UI/runtime support
- dead legacy behavior that has no clear component-author use case

When a removed helper still sounds useful, prefer reintroducing it later with a
clearer contract. For example, a future hit-test API should be defined as
geometry/UI behavior instead of keeping an old ad hoc DOM helper.

### Attached UI objects

Menus, popups, overlays, and similar objects are attachment relations, not generic child composition.

Their lifecycle and positioning belong to:
- the owning component
- the UI-owned controller/service
- or a dedicated interaction manager

`Component.isUiAvailable()` describes effective local UI availability: the
component is document-inserted, locally visible, enabled when it exposes
`isEnable()`, and its direct parent is available. This does not change the
component's own `isVisible()` value or any external runtime profile.
`componentUiAvailabilityChanged(event)` is delivered to component listeners
when this derived value changes. Containers refresh their direct children;
each child handles its own attachments and propagates to its own children.
Menu managers observe their owner and menu items instead of inspecting
ancestor DOM or changing descendant visibility. Showing an owner again does
not reopen a dismissed popup.

The tab context menu controller observes the availability of its `TabContainer`
and dismisses its popup when the owner becomes unavailable. Modal focus isolation
also requires effective UI availability. Hiding an ancestor releases the modal's
focus ownership while retaining its own open state; showing the ancestor restores
focus isolation for the still-open dialog, including nested dialogs.

Visibility, document and parent transitions refresh availability automatically.
Components whose models provide enabled state must also call
`refreshUiAvailability()` from their model-change handler, including model
replacement. `Tool` and `AbstractButton` do this for shared models as well as
changes made through their own controller. Runtime accept/subscription policy
continues to use its explicit runtime profile and lifecycle contract.

## Rendering rules

### `UI.transform(...)`

`UI.transform(...)` is the projection step of logical-unit state at a specific point in time.

It may:
- read current component/model state
- update DOM accordingly
- synchronize direct structural parts known by contract
- synchronize internal helpers/controllers needed for rendering/interaction

It must not:
- perform arbitrary deep mutations outside direct knowledge
- introduce hidden state ownership

### Render helpers

Render helpers are allowed for:
- simple repeated list items
- high-volume row/column rendering
- snapshot-like rendering of known visual states

They must not become canonical state owners or implement business mutations.

### Collection components

For simple collection components such as `List`, item/row DOM is UI projection.
Items are model data with stable ids; they are not child MVC components unless a
specific item starts owning its own state, lifecycle, nested collection, or
coordination logic.

Root collection APIs should speak in domain terms such as `selectItemById`,
`updateItemById`, `moveItemById`, `setItems`, and descriptor snapshots.
Collection components should also expose boundary helpers for stable lookup and
guards, for example `hasItem()`, `hasNode()`, `hasCell()`, `canSelect...()`,
`is...Selected()`, and `getSelected...Descriptor()`. These helpers are the
supported way for developer code and renderers to ask the root component about
its own model; callers should not inspect projected DOM structure or walk into
internal render helpers to answer those questions.
Renderer hooks may reuse DOM or stateful rendering helpers, but mutations still
go through the root component/model API and semantic transport commands. A
renderer may expose a checkbox, input, or custom control, but the control should
call the root update/request API instead of keeping canonical state in DOM.
Inline editors follow the same rule: opening/cancelling an editor is local UI
interaction state, while commit uses the collection root update/request API.
The renderer/editor context is part of the component-author API: it exposes the
root component, the current descriptor snapshot, role-local indexes, the
projection element/document, fresh descriptor readers such as
`getItemDescriptor()`, `getNodeDescriptor()` and `getCellDescriptor()`, and
callbacks such as `updateItem()`, `updateNode()`, `updateCell()`,
`select...()`, `commitCell()` and `cancelEdit()`.

### Component author public surface

Useful root components must expose a stable developer-facing surface in domain
terms. This surface is how application/component authors coordinate components;
it is not a mirror of the internal child tree.

The public surface should be built from:
- descriptor snapshots with stable ids, for example selected/current item,
  context, pane, slot, tool, content, row, column, or cell descriptors
- local domain mutators for the owner model, for example `selectContext()` or
  `moveItemById()`
- request helpers for user/application intent, for example
  `requestSelectContext()` or `requestUpdateCell()`. A request helper should
  route through semantic transport when the component is a runtime participant
  and keep the local owner fallback for direct/component-author use.
- role target helpers, for example `getRoleTarget(role)`, so UI code resolves
  the active template role instead of binding behavior to hardcoded DOM
  selectors.
  Component authors can use base `requestRuntimeCommand()` or custom
  `requestRuntimeIntent()` to keep this sender/target/room/fallback pattern
  canonical while still exposing domain-specific request methods on the root
  component.
- renderer/editor hooks that adapt custom UI to the same root API, for example
  `setItemRenderer()`, `setNodeRenderer()`, `setCellRenderer()`, and
  `setCellEditor()`
- DnD extension hooks, such as `setDraggableProgram()`,
  `getDraggableProgram()`, `setDropZoneProgram()`, and
  `getDropZoneProgram()`. DnD programs are public component-author hooks, but
  pointer/ghost interaction remains separate from semantic request APIs.
- initialization-time template/role replacement, so a project can change
  markup through the theme/template contract without changing ownership

Executable component authoring reference:
`tests/components/ComponentAuthoringReference.test.js`. It defines a small
test-only MVC component with `AuthorCounterModel`, `AuthorCounterPanel` and
`AuthorCounterPanelUI`: model state is exposed through a root descriptor/mutator,
UI clicks call the root request helper, ordinary command messages use
`requestRuntimeCommand()`, a transient preview command uses custom
`requestRuntimeIntent()`, facts use `publishRuntimeFact()`, and DOM elements are
resolved through `getRoleTarget(role)` against the active
`ComponentUI`/`RoleTemplate`. Simple `data-ym-role` templates use
`createDataRoleTemplate()`; complex selector contracts still use
`createRoleTemplate()`. It also defines tiny
`AuthorCounterDragProgram` / `AuthorCounterDropProgram` classes: drag permission
and preview/drop checks stay in DnD programs, while the final `drop()` calls the
root `requestSetValue()` helper instead of mutating DOM or model state directly.
The same file includes `AuthorCounterDashboard`, a composite root that owns two
direct `AuthorCounterPanel` children with the same `pluginId` and different
`instanceId`s. It uses `getChildByRuntimeTarget()` and
`describeChildRuntimeTarget()` to coordinate those direct useful children
without positional `[0]` lookups, DOM traversal, or deep child chains. The
example intentionally has no deep-child API and does not call
`sender.sendMessage(...)` directly from useful root components.

Practical author checklist: `docs/component-authoring.md`.

Current useful root components expose these public API groups:
- `TabbedPane`: `openContext()`, `selectContext()`, `closeContext()`,
  `moveContext()`, `moveContextToIndex()`, `updateContext()`,
  `setCloseMode()`, `getCloseMode()`, `isContextClosable()`,
  `getContextDescriptors()`, `getContextDescriptorById()`,
  `requestSelectContext()`, `requestCloseContext()`,
  `requestMoveContext()`, `requestMoveContextToNewGroup()`,
  `requestMoveContextToAdjacentGroup()`, `requestUpdateContext()`
- `Palettes`: `getSlotDescriptors()`, `getSlotDescriptorById()`,
  `getSelectedSlotDescriptor()`, `getActivePluginBindingDescriptor()`,
  `requestSelectSlotById()`, `requestToggleSlotSelectionById()`,
  `requestMoveSlotToIndex()`, `requestSetSlotHeightPx()`,
  `requestSetPanelWidthPx()`, `requestSetSizeMode()`
- `Instruments`: `getItemDescriptors()`, `getItemDescriptorById()`,
  `getItemDescriptorByPluginRef()`, `getSelectedItemDescriptor()`,
  `getActivePluginBindingDescriptor()`, `requestSelectItem()`,
  `requestExecuteItemCommand()`, `requestMoveItem()`
- `SplitPane`: `getPaneDescriptors()`, `getPaneDescriptor()`,
  `insertPane()`, `removePane()`, `requestSetOrientation()`,
  `requestResizeDivider()`, `requestSetPrimarySizePx()`,
  `requestInsertPane()`, `requestRemovePane()`,
  `moveTabbedPaneContextToNewGroup()`,
  `moveTabbedPaneContextToAdjacentGroup()`
- `ModalDialog`: `getActionDescriptors()`, `getContentDescriptors()`,
  `getActiveContentComponent()`, `requestOpen()`, `requestClose()`,
  `requestSetContent()`, `requestSelectContent()`,
  `requestTriggerAction()`
- `List`: `getItemDescriptors()`, `getItemDescriptorById()`,
  `getSelectedItemDescriptor()`, `setItemRenderer()`,
  `requestSelectItem()`, `requestUpdateItem()`, `requestMoveItem()`
- `Slider`: `getValueDescriptor()`, `setRange()`, `setValue()`,
  `requestSetValue()`, `requestSetState()`, `requestSetRange()`, `setLabel()`,
  `requestSetLabel()`, `setDisabled()`, `requestSetDisabled()`
- `ColorPicker`: `getValueDescriptor()`, `setValue()`, `requestSetValue()`,
  `setAlpha()`, `requestSetAlpha()`, `requestSetState()`, `setLabel()`,
  `requestSetLabel()`, `setDisabled()`, `requestSetDisabled()`
- `ProgressBar`: `getValueDescriptor()`, `getProgressRatio()`, `setRange()`,
  `requestSetRange()`, `setValue()`, `requestSetValue()`, `requestSetState()`,
  `requestSetLabel()`, `setIndeterminate()`,
  `requestSetIndeterminate()`
- value component authoring helpers: `resolveComponentStateConfig()`,
  `hasStateProperty()`, `normalizeComponentNumber/String/Boolean/Range()`,
  `normalizeComponentRangeValue()`, `pickComponentStatePatch()`,
  `createSparseStateConfig()`
- `Tree`: `getVisibleNodeDescriptors()`, `getNodeDescriptorById()`,
  `getSelectedNodeDescriptor()`, `setNodeRenderer()`,
  `requestSelectNode()`, `requestToggleNode()`, `requestUpdateNode()`
- `Table`: `getColumnDescriptors()`, `getRowDescriptors()`,
  `getCellDescriptor()`, `getSelectedCellDescriptor()`,
  `setCellRenderer()`, `setCellEditor()`, `requestSelectCell()`,
  `requestUpdateCell()`, `startCellEdit()`, `commitCellEdit()`,
  `cancelCellEdit()`
- `HtmlSurface`: `setDocumentHtml()`, `getNodeDescriptorById()`,
  `getSelectedNodeDescriptor()`, `getSelectionDescriptor()`, `selectNodeById()`,
  `clearSelection()`, `patchNodeAttributes()`, `setAllowScripts()`,
  `allowsScripts()`, `requestSelectNode()`, `requestClearSelection()`,
  `requestPatchNodeAttributes()`, `publishSelectionChanged()`
- `HtmlSelectionInspector`: `setSelectionDescriptor()`,
  `getSelectionDescriptor()`, `getSelectedNodeDescriptor()`,
  `clearSelectionDescriptor()`, `setSurfaceTarget()`, `getSurfaceTarget()`,
  `setAttributeControls()`, `getAttributeControls()`,
  `requestPatchSelectedAttributeControls()`,
  `requestPatchSelectedNodeAttributes()`

If a developer needs data or behavior that is not represented by a root API
group, add a root-level descriptor, query, mutator, request helper, or renderer
context helper. Do not make the caller walk `getChild()` chains, inspect
structural children, or read DOM projection details to coordinate components.

DnD is a separate interaction surface over the same boundary. A component author
customizes drag/drop through `DraggableProgram` and `DropZoneProgram`, while the
real drop operation still calls the owner component public API, for example a
`requestMove...()` helper. Pointer hover, native drag image, threshold and ghost
placement do not become bus/replay messages. Native browser payloads, such as
files from `DataTransfer.files`, enter through payload-specific
`DropZoneProgram` hooks (`dropPayloadCondition()` / `dropPayload()`) instead of
pretending to be component children.

For request helpers, do not hand-build message envelopes in each component. Use
`requestRuntimeCommand(name, meta, fallback, options)` for ordinary semantic
commands. It adds canonical `meta.target`, uses the component runtime room,
sends through the runtime sender when available, and executes the provided
fallback when the component is used without runtime wiring. Components with a
custom descriptor/factory can use the lower-level
`requestRuntimeIntent(name, meta, createJobMessage, fallback)`, for example a
transient preview command that should not look like an ordinary semantic
command.
Settings/inspector components that intentionally command another root component
should use `requestRuntimeCommandToTarget(name, target, meta, fallback, options)`
or `requestRuntimeIntentToTarget()` with a custom message factory. The explicit
target replaces any `meta.target` supplied by caller code and keeps cross-root
cooperation on the same sender/target/room/fallback pattern.

For observation messages, use `publishRuntimeFact(name, meta, options)` instead
of reusing request helpers. It keeps the component runtime room and sender
behavior, but deliberately does not add `meta.target`; facts/events are fan-out
observations whose source is handled by runtime sender context. Components with
a custom fact descriptor can still pass a `createJobMessage` factory as the
third argument.

Direct `sender.sendMessage(create...JobMessage(...))` calls in `src/components`
are reserved for runtime services/support objects, not useful root component
APIs. Lifecycle policy support, plugin placement communicators, plugin runtime
support, and planning/task/undo runtimes may build transport envelopes directly;
visual root components should expose domain helpers and route through
`requestRuntimeCommand()`, custom `requestRuntimeIntent()`, or
`publishRuntimeFact()`.

## Designing new components

### Design from the logical unit outward

Start with:
1. What is the component for?
2. What does the platform user want to do with it?
3. What are the mandatory parts required for that usefulness?
4. Which parts are public contract parts and which are internal implementation parts?

Prefer semantic root APIs such as:
- `openHost(host)`
- `addItem(data)`
- `setActiveDocument(id)`
- direct-owner child queries for direct children, for example `getTabs()` or
  `getMenuItems()`
- generic rendering/interaction subtree traversal through direct-child query
  snapshots

Avoid root APIs that mirror internal implementation types such as:
- `addTab(tab)`
- `setLeafItem(item)`
- `attachInternalNode(node)`
- raw backing child arrays
- raw child lookup by global index
- raw child counts where the caller needs a domain-specific state question
- raw child removal by global index or generic id
- generic child type lookup where the caller needs a domain-specific child type
- generic child id lookup where the caller needs a domain-specific child type
- generic `getComponentOf(...)` names where label, command, id, or path have
  different domain meanings

### Identify roles before classes

Before introducing classes, identify:
- root logical unit owner
- state owner
- ordering/selection owner
- content lifecycle owner
- leaf item
- internal structural helper
- rendering helper
- interaction helper
- transport adapter
- capability provider

### Introduce nested owners when invariants exist

If a part has its own:
- state
- invariants
- add/remove/update operations
- ordering
- selection
- lifecycle
- coordination logic

then it usually deserves its own owner/component/container.

### Leaf components

Use leaf components for leaf responsibilities only.

A leaf is appropriate when the part:
- mostly stores local item state
- does not own a sub-collection
- does not coordinate several sub-parts
- does not define a separate subsystem
- mostly describes local rendering state

### Parent knows child by role, not internals

A parent may know a direct child only by:
- the child’s architectural role
- the child’s public contract
- the capabilities it needs from that child

### Pass capabilities, not internal objects

Prefer narrow capability APIs instead of passing concrete internal objects.

Good examples:
- tab presentation API
- selection API
- close API
- activation API
- menu trigger API
- document operation API

### Decompose downward through direct owners

When logic becomes too complex for the root component:
1. identify the grouped responsibility
2. introduce or use the direct owner for that grouped part
3. move the logic there
4. keep the root aware only of that owner’s contract

## Project-specific guidance

### Tab systems

For tab systems:
- `Tab` is a leaf item/view-model
- `TabContainer` owns tab state
- `TabbedPane` is a shell/coordinator for the logical unit
- `TabContentHost` owns hosted tab content lifecycle and exposes it as content,
  not as generic container children
- content lifecycle must not live inside `Tab`
- workspace/editor capabilities must be attached to a concrete runtime
  participant, not to the generic `TabbedPane` class
- overflow presentation belongs to the tab container rendering/interactivity layer
- hidden tab calculation must not become a second owner of tab state

### Menus and popups

Menus and popups may be attached UI objects.
Positioning and visibility are interaction/rendering concerns.
Menu attachment does not automatically mean domain child ownership.
Menu logic that needs menu entries should use menu item APIs instead of generic
child arrays.

### DnD template markers

DnD template attributes are wiring markers, not domain identity.
The detailed user-facing DnD program contract lives in `docs/dnd-contract.md`.
The broader template marker inventory for layout replacement lives in
`docs/template-contract.md`.

For draggable roots:
- `data-dnd-draggable` marks the DOM node where native drag listeners are installed
- `data-dnd-draghandle` limits component movement to an explicit handle; this is
  important when draggable/plugin content lives inside another draggable component
- the drag format/name comes from `DraggableProgram.getName()`
- exported browser formats such as `text/plain` and `text/html` come from
  `DraggableProgram.getDataTransferFormats()`
- data-export components can return `false` from `DraggableProgram.usesPlatformGhost()`
  so browser targets consume `DataTransfer` while the source component stays mounted
- the component identity used by drop zones comes from `draggableComponent.getName()`

For drop zones:
- `data-dnd-dropzone="name"` selects the drop-zone program through `component.getDropZoneProgram(name)`
- `data-dnd-role="role"` defines the component child role used by DnD
- when `data-dnd-role` is absent, DnD falls back to `data-ym-role`
- native payload drop zones can accept payload names such as `native:files`
  without defining a draggable component source

Changing a template may move these markers, but must not rename runtime roles or program
names unless the component contract is changed at the same time.

Component UIs may configure draggable/drop-zone programs, but the programs belong
to the component API. DnD DOM registration is owned by the shared `ComponentUI`
lifecycle (`install`, `insert`, `rebuild`, `remove`, `uninstall`).

### Template Replacement

Platform users may replace component templates during application initialization
through the public theme API:

```js
Yoomount.theme.ThemeManager.getInstance().setTemplate("Frame", Yoomount.theme.createRoleTemplate({
    html: "...",
    roles: {
        center: '[data-ym-role="frame-center"]'
    },
    defaultRole: "center",
    requiredRoles: ["frame-root", "frame-center"]
}));
```

Direct module imports of `ThemeManager` and `createRoleTemplate` remain useful
inside platform code, but application/plugin authors should treat
`Yoomount.theme` as the stable public namespace. `Yoomount.components` does not
export theme helpers.

When template replacement comes from a runtime JSON object, application code may
call `Yoomount.theme.applyRuntimeThemeConfig(config)` during initialization. It
uses the same normalization and replacement semantics as bootstrap: declared
`theme.templates` replace the current template map, an explicit empty map clears
it, and a missing theme section leaves programmatic registrations untouched.

This is intended for initialization/configuration. Runtime `setRoleTemplate()`
is a separate rebuild path and should not become the primary theming mechanism.
Custom templates must keep the component contract markers needed by the
component UI, DnD, menu/popup attachment, and child-role projection.

An explicit runtime rebuild preserves component/model state and direct child
DOM, reprojects visibility and content, and rebinds the owner's DOM controllers.
It does not emit document insert/remove events for the retained component tree.

The runtime JSON config may also declare the same template replacement under
`theme.templates` before component construction:

```json
{
  "theme": {
    "templates": {
      "Frame": {
        "html": "<main data-ym-role=\"frame-root\"></main>",
        "roles": {
          "center": "[data-ym-role=\"frame-center\"]"
        },
        "defaultRole": "center",
        "requiredRoles": ["frame-root", "frame-center"]
      }
    }
  }
}
```

Built-in template packs may be selected without inlining every HTML template in
the JSON:

```json
{
  "theme": {
    "templatePack": "studio"
  }
}
```

`templatePack` is expanded first and explicit `theme.templates` entries override
templates from the pack. This keeps application configs small while preserving
the same `RoleTemplate` contract.

`theme.templates` is a bootstrap-level replacement map, not an incremental
patch over the previous global `ThemeManager` state. If `theme.templates` is
declared, bootstrap installs exactly that map; an explicitly empty object clears
previous template registrations. If `theme.templates` is omitted, bootstrap does
not touch templates registered programmatically before startup.

Template replacement is applied before frame/layout construction. It therefore
affects components created from `layout.children` and components created later
from component state, such as `Slot` instances created by `Palettes.state.slots`.

### Overflow and layout helpers

Overflow/layout helpers are allowed when they:
- support rendering or interaction
- remain explicit in ownership
- do not replace the true owner of state
- do not bypass component boundaries

### Extensibility for platform users

Platform users should be able to:
- access mandatory public composite parts through stable API
- plug in custom child components where the contract allows it
- extend models by preserving expected methods
- use the public logical unit API without depending on hidden internal helpers
