# Список, дерево или таблица

Представьте, что вы показываете материалы выставки. Для выбора одного зала подойдёт `List`. Для структуры «зал → экспонат» удобнее `Tree`. Если у каждого экспоната есть название и статус готовности, используйте `Table`.

## Список залов

```js
const halls = {
    component: "List", role: "center",
    runtime: {
        pluginId: "Halls", instanceId: "halls",
        transport: {accept: {LIST_SELECT_ITEM: {family: "command"}}}
    },
    state: {items: [{id: "north", label: "Северный"}, {id: "south", label: "Южный"}]}
};
```

Передайте `halls` в `layout.children`. Метод `getSelectedItemId()` вернёт идентификатор выбранного зала. Добавьте `displayMode: "dropdown"` в `state`, если на панели мало места.

## Дерево экспонатов

В `state.nodes` положите узлы со своими `id` и `label`. Вложенные узлы идут в `children` родителя.

```js
const nodes = [{
    id: "north", label: "Северный зал", expanded: true,
    children: [{id: "mobile", label: "Мобиль"}]
}];
```

Для кликов по узлу и раскрытия ветви объявите `TREE_SELECT_NODE` и `TREE_TOGGLE_NODE` в `runtime.transport.accept` с семейством `command`. Давайте узлам разные идентификаторы во всём дереве. Одинаковые подписи допустимы.

## Таблица готовности

```js
const state = {
    columns: [
        {id: "name", label: "Работа", widthPx: 200},
        {id: "status", label: "Статус", widthPx: 120}
    ],
    rows: [{id: "mobile", cells: {name: "Мобиль", status: "В пути"}}]
};
```

Ключи в `cells` совпадают с `id` колонок. Для выбора и редактирования ячеек предусмотрены `TABLE_SELECT_CELL` и `TABLE_UPDATE_CELL`. Текущее содержимое доступно через `getCellDescriptor("mobile", "status")`. Если данные приходят с сервера, оставьте идентификаторы строк постоянными при сортировке.

У всех трёх компонентов можно изменить отображение данных. Сначала попробуйте `setItemRenderer`, `setNodeRenderer` или `setCellRenderer`. Если требуется заменить саму структуру элемента, посмотрите [руководство по темам](../guides/themes.md).
