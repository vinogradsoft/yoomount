# Как выбрать компонент

Начните с того, что видит человек, открывший редактор. Для двух документов достаточно одной группы вкладок. Для одновременного просмотра документа и его свойств добавьте разделитель.

| Задача | Компонент | С чего начать |
| --- | --- | --- |
| Занять страницу окном приложения | [Frame](../guides/theme-layout.md) | Создаётся при запуске. Разместите первый компонент в `center` |
| Показывать несколько документов по очереди | [TabbedPane](tabs.md) | `state.contexts`, `state.activeContextId` |
| Разделить рабочую область | [SplitPane](layout.md) | `state.panes` и дочерние элементы с ролями `pane:...` |
| Разместить инструменты по краям | [DockArea, Instruments, Palettes](layout.md) | `position`, `slots` |
| Собрать верхнюю строку меню | `TopBar` и `MenuBar` | Поместите `TopBar` в `top`, а `MenuBar` внутрь него |
| Связать содержимое редактора с документом | `EditorShell` | Вложите редактор с ролью `editor` |
| Встроить внешний интерфейс | [ExternalPluginHost](../guides/plugins.md) | `state.target` и `state.runtimeProfile` |
| Показывать HTML и выбирать элементы | [HtmlSurface](../guides/poster.md) | `state.documentHtml` и `data-ym-node-id` |
| Менять атрибуты выбранного элемента | [HtmlSelectionInspector](../guides/poster.md) | `state.surfaceTarget`, `state.attributeControls` |
| Показать варианты, вложенные разделы или строки | [List, Tree, Table](collections.md) | `items`, `nodes` или `columns` и `rows` |
| Задать число | [Slider](../guides/components.md) | `min`, `max`, `step`, `value` |
| Показать выполнение задачи | [ProgressBar](../guides/themes.md) | `value` или `indeterminate: true` |
| Выбрать цвет | `ColorPicker` | `value`, `alpha`, `label` |
| Принять файлы с компьютера | [FileDropZone](../guides/drag-and-drop.md) | `accept`, `multiple`, `maxSizeBytes` |
| Перетащить фрагмент разметки | `HtmlSnippet` | `label`, `html`, `text` |
| Менять порядок карточек в строке | `HorizontalDndStrip` и `HorizontalDndItem` | [Задайте правила переноса и подсветки](../guides/custom-dnd.md) |
| Запросить подтверждение | `ModalDialog` | Заголовок, текст и доступные действия |

## Как читать описания

`component` выбирает тип. `role` отвечает за место внутри родителя. `state` задаёт начальное состояние. `runtime` нужен, чтобы обратиться к экземпляру через шину. Например, два ползунка могут называться `Slider`, а отвечать за яркость и масштаб.

Для эксперимента замените `tabs` в [первом примере](../getting-started.md) этим объектом.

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

Шкала покажет 80%. В [примере с собственной темой](../../examples/custom-theme/) у того же компонента другая разметка.
