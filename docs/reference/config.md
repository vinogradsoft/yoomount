# Поля конфигурации

Для подсказок в редакторе подключите [декларации TypeScript или JSON Schema](../guides/types.md).

Самая маленькая осмысленная конфигурация содержит один компонент в центре окна.

```json
{
  "layout": {
    "children": [
      {
        "component": "ProgressBar",
        "role": "center",
        "state": {"value": 65}
      }
    ]
  }
}
```

Сохраните этот JSON как `editor.json` в каталоге вашего сайта. Загрузите его вместо объекта из JavaScript.

```js
const app = Yoomount.app.createYoomountApp();
const source = app.createUrlProvider({url: "./editor.json"});
const {frame} = await app.start(source);
```

## Верхний уровень

| Поле | Назначение |
| --- | --- |
| `name`, `title`, `description` | Описание окна для приложения |
| `layout.children` | Компоненты верхнего уровня |
| `layout.roleOverrides` | CSS-селекторы для отдельных мест в окне. [Пример перемещения шкалы](../guides/theme-layout.md) |
| `layout.runtime` | Адрес и сообщения корневого окна |
| `theme.templatePack` | Набор шаблонов. В проект входит `studio` |
| `theme.templatePacks` | Имена наборов, применяемых по порядку после `templatePack` |
| `theme.templates` | [Индивидуальные шаблоны](../guides/themes.md), ключи совпадают с именами типов |
| `styles.css` | Массив описаний дополнительных ссылок на CSS. Основной CSS удобно подключить в HTML |
| `plugins.catalog` | Адреса манифестов и скриптов |
| `plugins.assembly` | Экземпляры плагинов и правила их активации. Для [загрузки по первой команде](../guides/lazy-plugin.md) задайте `activation.eager: false` и настройте манифест |
| `automation.recordReplay` | Настройки [записи и повтора команд](../guides/replay.md) |

## Компонент в дереве

У каждого узла в `children` обязательны два поля. `component` — имя из фабрики, например `SplitPane`. `role` задаёт место внутри непосредственного родителя. В объекте запуска `children` принадлежит `layout`, а внутри узла компонента — самому узлу.

Чтобы изменить место для детей одного контейнера, укажите у него `roleOverrides` рядом с `children`. Ключом служит роль ребёнка, значением — CSS-селектор внутри шаблона родителя. Например, если добавить в `layout` поле `roleOverrides: {right: '[data-ym-role="frame-bottom"]'}`, дети с ролью `right` попадут в нижнюю область окна Studio. О том, как [связаны роли, разметка и CSS](../guides/theme-layout.md), читайте в руководстве по темам.

В `state` указывайте поля выбранного компонента. Например, `contexts` для вкладок и `panes` для разделителя. В `runtime` задаются `pluginId`, `instanceId`, `room`, `transport` и `capabilities`. Если задаёте `runtime`, укажите непустой `pluginId`.

Поле `runtime.room` задаёт комнату по умолчанию. В `runtime.transport.subscribe` можно выбрать область подписки через `scope`. Значения `exact`, `branch` и `global` разобраны [на примере трёх станций](../guides/rooms.md).

## Как проверить действия до запуска

Допустим, вкладки видны и переключаются, но перетаскивание ничего не меняет. Проверьте конфигурацию до того, как создавать окно. Для объекта `config` достаточно вызвать один метод.

```js
const source = new Yoomount.bootstrap.RuntimeConfig({jsonObject: config});
const report = source.getLayoutDiagnostics();
console.table(report.issues.map(({severity, message}) => ({severity, message})));
```

Для двух вкладок без команды перемещения в отчёте появится `missing-layout-command`. Поле `details.path` укажет, где добавить запись, например `layout.children[0].runtime.transport.accept.TABBED_PANE_MOVE_TAB`. Значение записи — `{family: "command"}`. Если команда есть, но указаны другое семейство или другая комната, ищите `layout-command-route-mismatch`.

При запуске такие предупреждения также попадут в консоль. Они учитываются в `summary.warnings` и не мешают открытию окна. Ошибки структуры, например повтор одного адреса у двух узлов, дают `healthy: false` и останавливают запуск. У уже открытого редактора отчёт доступен через `editor.config.getLayoutDiagnostics()`.

Проверка смотрит на начальное состояние вкладок, ползунков, выбора цвета, разделителей, списков, таблиц и деревьев. Она охватывает основные действия мышью и клавиатурой. Команды собственных компонентов и действия, которые появляются позже, проверяйте отдельно. Если вы переопределили `runtime.transport`, перечислите нужные команды явно.

## Как выбрать очередь

По умолчанию доставка сообщений происходит асинхронно в той же странице. Если нужен отдельный Worker, скопируйте файл из сборки рядом с остальными ресурсами. Передайте адрес относительно страницы в параметры источника.

```js
const app = Yoomount.app.createYoomountApp();
const source = app.createUrlProvider({
    url: "./editor.json",
    queueTransport: {type: "worker", url: "./dist/queue-worker.js"}
});
await app.start(source);
```

Для настроек в памяти используйте `app.createStaticProvider(config, {queueTransport})`. Параметр `queueTransport` передаётся при создании источника. Путь к Worker задаётся относительно страницы, даже если сам файл JSON лежит в другом каталоге.

Вариант `{type: "local"}` работает по умолчанию. Вариант `{type: "worker", url: "/dist/queue-worker.js"}` переносит очередь в Worker. Подробнее о [порядке доставки и выборе режима](../guides/queue.md).

## Настройки журнала и повтора

В объекте приложения раздел `automation` находится рядом с `layout`. Для [группы вкладок](../../examples/basic-editor/main.js) можно ограничить запись выбором документа.

```json
{
  "automation": {
    "recordReplay": {
      "recorder": {
        "enabled": true,
        "mode": "macro-record",
        "logKey": "tour",
        "phases": ["send"],
        "allow": ["TABBED_PANE_SELECT_TAB"],
        "max": 50
      },
      "replay": {
        "allow": ["TABBED_PANE_SELECT_TAB"],
        "delayMs": 600
      }
    }
  }
}
```

| Поле внутри `recordReplay` | Что меняется |
| --- | --- |
| `recorder.enabled` | По умолчанию запись выключена |
| `recorder.mode` | `macro-record` отбирает действия для повтора. Для [разбора сообщений](../guides/messages.md) используйте `trace-all-bus` с нужными семействами |
| `recorder.logKey` | Имя журнала в памяти шины. В примере его читает `bus.getRecordReplayLog("tour")` |
| `recorder.max` | Число последних записей, по умолчанию 1000 |
| `recorder.phases` | По умолчанию сохраняется `send`. Для диагностики можно добавить `dispatch` |
| `recorder.recordableFamilies` | Явный набор семейств, например `["command", "fact"]` для изучения команды и её последствий |
| `recorder.allow`, `replay.allow` | Имена сообщений для записи и для повтора выбираются отдельно. При пустом списке могут использоваться правила приложения и плагинов |
| `replay.delayMs` | Пауза в миллисекундах после каждого шага, по умолчанию 0 |

В обеих секциях можно дополнительно ограничить сообщения по семействам (`allowFamilies`) и комнатам (`allowRooms`). Если задано несколько фильтров, сообщение должно пройти каждый из них. Исключения задают `excludeNames`, `excludeFamilies` и `excludeRooms`.

В фильтрах записи и повтора `"weather.north"` охватывает всю ветку, `"=weather.north"` выбирает только саму комнату, а `"weather.north.*"` — только её прямых потомков. В [подписках плагинов](../guides/rooms.md) укажите обычный путь и отдельное поле `scope`.

Если приложение работает через команды рабочей области в комнате `workspace.host`, можно использовать встроенный набор `presets: [{id: "workspace"}]` внутри `recordReplay`. Профиль `allowlistProfile: "session"` в секциях `recorder` и `replay` включает открытие документа, выбор документа и смену представления. У обычного `TabbedPane` свои команды `TABBED_PANE_*`. Для них оставьте явные списки из примера выше.

Пошаговый пример показывает, [как получить журнал и проверить серию перед запуском](../guides/replay.md).

[Проверка ошибок](../troubleshooting.md) · [API запуска](api.md)
