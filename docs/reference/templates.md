# Роли элементов в шаблонах

Компонент находит части своего интерфейса по атрибуту `data-ym-role`. Например, у вкладки заголовок и кнопка закрытия выполняют разные действия. При замене HTML сохраните нужные роли, даже если меняете классы, порядок и вложенность элементов.

В таблице собраны роли из проверок встроенных шаблонов. Для конкретной замены посмотрите ещё и селекторы в [описании темы](../../src/themes/studio/templateDescriptors.js). В собственном шаблоне имена ключей в `roles` должны совпадать с теми, которые запрашивает компонент.

| Компонент | Значения `data-ym-role` |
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

[Пример замены разметки](../guides/themes.md) · [Области перетаскивания](../guides/drag-and-drop.md) · [Ручка и кнопки на одной карточке](../guides/custom-dnd.md)
