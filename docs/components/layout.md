# Как разделить окно

В [редакторе афиши](../../examples/layout/main.js) слева открыты вкладки, справа — свойства выделенного элемента. Потяните вертикальную границу между ними. У каждой области своя минимальная ширина.

## Начните с двух областей

В теме Studio у `Frame` есть места `top`, `left`, `center`, `right` и `bottom`. Оставьте ненужные места пустыми. Если панель должна перемещаться под документ при сужении окна, это можно [описать в теме](../guides/theme-layout.md). Чтобы пользователь мог менять ширину областей мышью, поставим в `center` компонент `SplitPane`.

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

`documents` и `properties` объявлены в [примере](../../examples/layout/main.js). Для каждой области нужны пара из `id` и роли `pane:<id>`. Если переименовать `pages` в `canvas` только в одном месте, компонент потеряет своё место.

`horizontal` ставит области рядом, `vertical` располагает их друг под другом. Во втором случае размеры относятся к высоте. Чтобы получить две панели справа одна над другой, поместите второй `SplitPane` с вертикальной ориентацией в `pane:properties`.

## Когда удобнее боковая панель

Пользователь может захотеть убрать инструменты с экрана, оставив документ открытым. Для этого поместите `DockArea` в `left` или `right`. Роль `items` внутри этой области принимают панели с инструментами.

```js
const tools = {
    component: "DockArea", role: "left", state: {position: "left"},
    children: [{component: "Instruments", role: "items", state: {position: "left"}}]
};
```

Здесь есть место для инструментов, но сами кнопки ещё не заданы. В `state.slots` панели можно описать содержимое отдельных мест. За порядок соседних панелей отвечает `DockArea`. Если одна из панелей должна оставаться на месте, задайте для неё `state.dockItemMovable: false`.

[Сохранить расположение панелей](../guides/state.md) · [Разобраться с перетаскиванием](../guides/drag-and-drop.md)
