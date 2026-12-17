# Роли элементов в шаблонах

Если вы создаёте первую тему, начните с [замены разметки индикатора](../guides/themes.md) или [размещения детей в окне](../guides/theme-layout.md).

## Поля шаблона

| Поле | Что указать |
| --- | --- |
| `html` | Разметку с одним корневым элементом. Представление назначит корню идентификатор компонента |
| `roles` | Связь имён, которые использует компонент, с элементами его разметки |
| `defaultRole` | Ключ из `roles` для программного добавления без явной роли. В конфигурации поле `role` у ребёнка обязательно |
| `requiredRoles` | Какие маркеры должны присутствовать на корне или внутри него |

В JSON и в `Yoomount.theme.createRoleTemplate` значениями `roles` служат **CSS-селекторы**. У `requiredRoles` перечислены значения атрибута `data-ym-role`. Например, такую тему можно передать при запуске приложения.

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

В `Yoomount.theme.createDataRoleTemplate` достаточно пар вида `controls: "reader-fields"`. Функция построит селектор сама. Если опустить `requiredRoles`, обязательными станут все маркеры из `roles`. В явном списке можно указывать и ключи, и сами маркеры. Массив `roles: ["title", "body"]` подходит для случая, когда ключи и маркеры совпадают.

## Как выбираются шаблон и место вставки

1. У экземпляра есть шаблон, установленный через `component.setRoleTemplate(template)`? Тогда используется он. Вызов `component.setRoleTemplate(null)` возвращает выбор теме.
2. В общей теме библиотека ищет шаблон по типу компонента, например `Frame`. Сначала при запуске загружаются наборы из `theme.templatePack` и `theme.templatePacks` по порядку. Поверх них применяются `theme.templates`. Последнее определение одного типа заменяет предыдущее целиком.
3. Если замены нет, представление использует встроенный шаблон.
4. Для размещения ребёнка обычный контейнер сначала проверяет свой `roleOverrides[role]`, затем `roles[role]` выбранного шаблона. Значение `roleOverrides` всегда записывают CSS-селектором. На уровне окна это `layout.roleOverrides`.

Для детей выбирайте отдельный узел **внутри** корня родителя. Старайтесь, чтобы селектор указывал ровно на один элемент. Несколько детей могут делить этот элемент. Если при первой вставке селектор для роли не задан, обычный контейнер может добавить ребёнка прямо в корень. При замене шаблона существующему ребёнку с именованной ролью уже нужен явный селектор.

| Что проверить в приложении | Как получить результат |
| --- | --- |
| Какие шаблоны входят в Studio | `Yoomount.theme.STUDIO_THEME_TEMPLATE_DESCRIPTORS` |
| Селектор в описании шаблона без учёта переопределений | `Yoomount.theme.getTemplateRoleSelector(template, "right")` |
| Куда указывает роль у текущего экземпляра | `frame.getRoleTarget("right")` |
| Какие компоненты числятся в роли | `frame.getChildrenInRole("right")` |
| Что задано для этой роли у отдельного контейнера | `frame.getRoleOverride("right")` |

## Места для детей в Studio

| Родитель | Роль ребёнка | Где он появится |
| --- | --- | --- |
| Frame | `top`, `left`, `center`, `right`, `bottom` | Соответственно в `frame-top`, `frame-left`, `frame-center`, `frame-right`, `frame-bottom` |
| DockArea | `items` | В `dock-area-items`. Контейнер сам помещает панели в эту группу |
| Slot | `head`, `control` | В заголовке `slot-head` или в содержимом `slot-content` |
| HorizontalDndStrip | `items` | В `horizontal-dnd-strip-items`. Для сортировки сохраните [атрибуты DnD](../guides/custom-dnd.md) |
| SplitPane | `pane:<id>` | В области с соответствующим `id` из `state.panes` |

У [SplitPane](../components/layout.md) области и разделители создаются программно. Для области с `id: "pages"` задайте ребёнку `role: "pane:pages"`. Копировать сгенерированные разделители в HTML шаблона не нужно. У [вкладок](../components/tabs.md) за открытые документы отвечает `state.contexts`. Внутри шаблона `TabbedPane` есть отдельные места для заголовков и содержимого.

## Смена темы после запуска

`Yoomount.theme.ThemeManager.getInstance()` возвращает общий менеджер. Метод `setTemplate("Slider", template)` меняет шаблон типа, `setTemplates({Slider: slider, TopBar: toolbar})` меняет несколько за один вызов. Метод `clearTemplate("Slider")` удаляет запись. Компоненты с собственным шаблоном сохраняют его. Для отдельной панели используйте `panel.setRoleTemplate(template)`.

Перед переключением проверьте все занятые роли. Например, стандартный `TopBar` не содержит области `controls` из примера выше. Если вернуть его, пока внутри находятся ползунки, при перестройке возникнет ошибка `missing target selector for child role "controls"`. В новом варианте панели сохраните ключ `controls` и укажите для него подходящий элемент. Для смены только цветов достаточно CSS.

## Маркеры внутри компонентов

В этой таблице указаны узлы интерфейса. Среди них есть места для детей, подписи, кнопки и элементы, которые создаются во время работы. Например, `slider-value` показывает число. Вставлять в него дочерний компонент не нужно.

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
