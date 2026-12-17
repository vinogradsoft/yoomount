# Lists, trees and tables

Imagine an exhibition catalogue. A list lets a visitor pick a hall. A tree groups exhibits by hall. A table lets staff compare each exhibit's name and delivery status.

## List the halls

```js
const halls = {
    component: "List", role: "center",
    runtime: {
        pluginId: "Halls", instanceId: "halls",
        transport: {accept: {LIST_SELECT_ITEM: {family: "command"}}}
    },
    state: {items: [{id: "north", label: "North"}, {id: "south", label: "South"}]}
};
```

Put `halls` in `layout.children`. Call `getSelectedItemId()` on the resulting list to read the selected hall. When space is tight, add `displayMode: "dropdown"` to its state.

## Expand a branch

Set `state.nodes` to an array of nodes. Each has an ID and label. Place nested items in a node's `children`.

```js
const nodes = [{
    id: "north", label: "North hall", expanded: true,
    children: [{id: "mobile", label: "Mobile sculpture"}]
}];
```

Use distinct IDs across the whole tree. Labels can repeat. If you override `runtime.transport`, include `TREE_SELECT_NODE` and `TREE_TOGGLE_NODE` in `accept` with `family: "command"` so users can select a node and expand a branch.

## Edit a status

```js
const state = {
    columns: [
        {id: "name", label: "Exhibit", widthPx: 200},
        {id: "status", label: "Status", widthPx: 120}
    ],
    rows: [{id: "mobile", cells: {name: "Mobile sculpture", status: "In transit"}}]
};
```

Use this object as the table's `state`. Each key in `cells` matches a column ID. `TABLE_SELECT_CELL` selects a cell and `TABLE_UPDATE_CELL` changes it. Inspect the result with `getCellDescriptor("mobile", "status")`. Keep server-provided row IDs stable when sorting.

For custom rendering start with `setItemRenderer`, `setNodeRenderer` or `setCellRenderer`. To change the surrounding structure see [templates and themes](../guides/themes.md).
