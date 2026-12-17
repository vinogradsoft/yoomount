# Template roles

For a first theme try [replacing a progress bar](../guides/themes.md) or [placing children in a frame](../guides/theme-layout.md).

## Template fields

| Field | Value |
| --- | --- |
| `html` | Markup with one root element. The UI assigns the component ID to that root |
| `roles` | Mapping between names used by the component and elements in its markup |
| `defaultRole` | Key from `roles` for programmatic insertion without an explicit role. Configured children still require `role` |
| `requiredRoles` | Markers that must be present on or inside the root |

In JSON and `Yoomount.theme.createRoleTemplate`, write **CSS selectors** in `roles`. List `data-ym-role` marker values in `requiredRoles`. This example can be passed directly to startup.

```json
{
  "theme": {
    "templates": {
      "TopBar": {
        "html": "<section data-ym-role=\"top-bar-root\"><div data-ym-role=\"reader-fields\"></div></section>",
        "roles": {"controls": "[data-ym-role=\"reader-fields\"]"},
        "defaultRole": "controls",
        "requiredRoles": ["top-bar-root", "reader-fields"]
      }
    }
  },
  "layout": {
    "children": [{
      "component": "TopBar",
      "role": "top",
      "children": [{"component": "Slider", "role": "controls", "state": {"value": 42}}]
    }]
  }
}
```

With `Yoomount.theme.createDataRoleTemplate` use pairs such as `controls: "reader-fields"`. The helper builds selectors for you. Omit `requiredRoles` to require every marker from `roles`. An explicit list may contain keys or markers. Use `roles: ["title", "body"]` when the keys and markers match.

## Template and placement precedence

1. An instance template set with `component.setRoleTemplate(template)` takes priority. Pass `null` to return to the theme.
2. The theme looks up a component type such as `Frame`. Startup applies `theme.templatePack`, then `theme.templatePacks` in order, then `theme.templates`. The last definition for a type replaces the previous one in full.
3. Without an override the UI uses its built-in template.
4. To place a child, an ordinary container first checks its `roleOverrides[role]` and then the chosen template's `roles[role]`. Always supply a CSS selector in `roleOverrides`. At frame level use `layout.roleOverrides`.

Give children a dedicated target **inside** the parent root. Aim for exactly one element per selector. Several children can share that element. During initial insertion an ordinary container can fall back to the root if no selector exists. When replacing a template with existing children, provide an explicit selector for each occupied named role.

| Question | Call or property |
| --- | --- |
| Which templates are in Studio? | `Yoomount.theme.STUDIO_THEME_TEMPLATE_DESCRIPTORS` |
| What does the template specify before overrides? | `Yoomount.theme.getTemplateRoleSelector(template, "right")` |
| Where does the instance point? | `frame.getRoleTarget("right")` |
| Which children have that role? | `frame.getChildrenInRole("right")` |
| What did the container override? | `frame.getRoleOverride("right")` |

## Studio child targets

| Parent | Child role | Target |
| --- | --- | --- |
| Frame | `top`, `left`, `center`, `right`, `bottom` | `frame-top`, `frame-left`, `frame-center`, `frame-right` and `frame-bottom` respectively |
| DockArea | `items` | `dock-area-items`. The container groups the panels here |
| Slot | `head`, `control` | The `slot-head` header or `slot-content` body |
| HorizontalDndStrip | `items` | `horizontal-dnd-strip-items`. Preserve the [DnD attributes](../guides/custom-dnd.md) for sorting |
| SplitPane | `pane:<id>` | Region with the corresponding `id` in `state.panes` |

[SplitPane](../components/layout.md) creates regions and dividers programmatically. For `id: "pages"` give the child `role: "pane:pages"`. Leave generated dividers out of the HTML. [Tabs](../components/tabs.md) use `state.contexts` for open documents. The `TabbedPane` template has separate places for headers and content.

## Change templates at runtime

`Yoomount.theme.ThemeManager.getInstance()` returns the shared manager. Use `editor.theme` for the mounted editor. Call `setTemplate("Slider", template)` for a single type or `setTemplates({Slider: slider, TopBar: toolbar})` for several. `clearTemplate("Slider")` removes an entry. Components with their own templates keep them. For one panel call `panel.setRoleTemplate(template)`.

Check every occupied role first. The standard `TopBar` lacks the `controls` target from the example above. Restoring it while the slider is inside raises `missing target selector for child role "controls"`. Keep `controls` in the new template and point it to a suitable element. Use CSS alone for a palette change.

## Markers inside components

The table includes child targets, labels, buttons and elements created at runtime. For example, `slider-value` displays a number. Leave it free of child components.

These markers come from checks of the built-in templates. Also inspect the selectors in the [Studio descriptors](../../../src/themes/studio/templateDescriptors.js) for the component you replace. Keep the keys in `roles` that its UI asks for.

| Component | `data-ym-role` values |
| --- | --- |
| `Frame` | `frame-root`, `frame-top`, `frame-left`, `frame-center`, `frame-right`, `frame-bottom` |
| `DockArea` | `dock-area-root`, `dock-area-items` |
| `MenuBar` | `menu-bar-root` |
| `MenuBarItem` | `menu-bar-item-root`, `menu-bar-item-title` |
| `PopUpMenu` | `popup-menu-root` |
| `MenuItem` | `menu-item-root`, `menu-item-icon`, `menu-item-title`, `menu-item-info` |
| `Palettes` | `panel-root`, `panel-drag-handle`, `panel-slots`, `panel-resize-handle`, `panel-expand-trigger`, `panel-collapse-trigger`, `panel-minimize-trigger` |
| `Instruments` | `panel-root`, `panel-drag-handle`, `panel-slots` |
| `List` | `list-root`, `list-items` |
| `ColorPicker` | `color-picker-root`, `color-picker-input`, `color-picker-alpha-input`, `color-picker-alpha-value`, `color-picker-preview`, `color-picker-value` |
| `ProgressBar` | `progress-bar-root`, `progress-bar-track`, `progress-bar-value`, `progress-bar-label` |
| `Slider` | `slider-root`, `slider-input`, `slider-value` |
| `ModalDialog` | `modal-root`, `modal-backdrop`, `modal-surface`, `modal-title`, `modal-close-trigger`, `modal-message`, `modal-content`, `modal-footer`, `modal-actions` |
| `Tree` | `tree-root`, `tree-nodes` |
| `Table` | `table-root`, `table-viewport`, `table-grid`, `table-head`, `table-body` |
| `Slot` | `slot-root`, `slot-icon`, `slot-head`, `slot-title`, `slot-content`, `slot-resize-handle` |
| `SplitPane` | `split-pane-root`, `split-pane-pane`, `split-pane-divider` |
| `Tool` | `tool-root`, `tool-icon` |
| `TopBar` | `top-bar-root` |
| `IconButton` | `icon-button-root` |
| `TabbedPane` | `tabs-container`, `workspace-container` |
| `TabContainer` | `tabs-list`, `tabs-overflow-space`, `tabs-header-controls` |
| `Tab` | `tab-root`, `tab-icon`, `tab-title`, `tab-close-trigger` |
| `HorizontalDndStrip` | `horizontal-dnd-strip-root`, `horizontal-dnd-strip-items` |
| `HorizontalDndItem` | `horizontal-dnd-item-root`, `horizontal-dnd-item-label` |
| `ExternalPluginHost` | `external-plugin-host`, `external-plugin-content` |
| `FileDropZone` | `file-drop-zone-root`, `file-drop-zone-surface`, `file-drop-zone-input`, `file-drop-zone-body`, `file-drop-zone-title`, `file-drop-zone-trigger`, `file-drop-zone-status`, `file-drop-zone-files` |
| `HtmlSnippet` | `html-snippet-root`, `html-snippet-icon`, `html-snippet-label`, `html-snippet-description`, `html-snippet-code` |
| `HtmlSelectionInspector` | `html-selection-inspector-root`, `html-selection-inspector-empty`, `html-selection-inspector-content`, `html-selection-inspector-summary`, `html-selection-inspector-patch`, `html-selection-inspector-attribute-controls`, `html-selection-inspector-apply`, `html-selection-inspector-fields` |
| `HtmlSurface` | `html-surface-root`, `html-surface-frame`, `html-surface-overlay`, `html-surface-selection` |
| `BasicButton` | `icon-button-root` |

[Replace the markup](../guides/themes.md) · [Drag and drop zones](../guides/drag-and-drop.md) · [Handles and buttons](../guides/custom-dnd.md)
