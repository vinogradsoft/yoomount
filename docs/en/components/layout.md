# Split the workspace

In the [poster editor](../../../examples/layout/README.en.md), tabs occupy the left side and properties appear on the right. Drag the divider. The editor gives each side a minimum width.

## Start with two panes

Studio provides five positions in the frame, `top`, `left`, `center`, `right` and `bottom`. Leave unused positions empty. For a responsive arrangement you can [place a toolbar below the document with CSS](../guides/theme-layout.md). To let a user resize the views, put a `SplitPane` in `center`.

```js
const split = {
    component: "SplitPane",
    role: "center",
    runtime: {
        pluginId: "Workspace",
        instanceId: "workspace",
        transport: {accept: {SPLIT_PANE_RESIZE: {family: "command"}}}
    },
    state: {
        orientation: "horizontal",
        panes: [
            {id: "pages", sizePx: 640, minSizePx: 240},
            {id: "properties", minSizePx: 200}
        ]
    },
    children: [
        {...documents, role: "pane:pages"},
        {...properties, role: "pane:properties"}
    ]
};
```

Use the `documents` and `properties` nodes from the [example](../../../examples/layout/main.js). Each pane ID pairs with a child role. If you rename `pages` to `canvas`, change its child's role to `pane:canvas` too.

`horizontal` places panes side by side. `vertical` stacks them and measures sizes as heights. To stack two inspectors on the right, put a second, vertical split pane in `pane:properties`.

## Dock the tools

A dock lets you group tools along an edge while the document stays open. Put a `DockArea` in `left` or `right`. Each panel in the dock uses the role `items`.

```js
const tools = {
    component: "DockArea", role: "left", state: {position: "left"},
    children: [{component: "Instruments", role: "items", state: {position: "left"}}]
};
```

This creates space for a tool panel. Describe the controls in its `state.slots`. The dock owns the order of neighboring panels. Set `state.dockItemMovable: false` on a panel that must remain in place.

[Save the layout](../guides/state.md) · [Drag and drop](../guides/drag-and-drop.md)
