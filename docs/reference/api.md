# Публичный API браузера

В примерах ниже `Yoomount` — это `window.Yoomount` после загрузки обычного скрипта или результат `import * as Yoomount from "yoomount"` в проекте со сборщиком. [Как подключить библиотеку](../getting-started.md) · [Уровни стабильности API](stability.md)

## Запуск приложения

```js
const app = Yoomount.app.createYoomountApp();
const {frame, bus, config} = await app.start({
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
});
```

| Метод | Когда пригодится |
| --- | --- |
| `Yoomount.app.mount(target, source, options)` | [Встроить редактор](../guides/embedding.md) в элемент страницы по ссылке или CSS-селектору |
| `Yoomount.app.startYoomountApp(source, options)` | Создать приложение и сразу запустить его с объектом настроек или поставщиком данных |
| `Yoomount.app.createYoomountApp(options)` | Сначала подготовить способ загрузки конфигурации |
| `app.createStaticProvider(config, options)` | Получить конфигурацию из памяти |
| `app.createUrlProvider({url, queueTransport})` | Загрузить JSON с сервера |
| `app.start(source)`, `app.mount(target, source)` | Получить Promise с объектом `{frame, bus, config, theme, onDestroy, destroy}` |
| `app.startDefault()` | Открыть пустое окно с локальной очередью без загрузки демонстрационного проекта |
| `Yoomount.app.startYoomountWithArgs(args)` | Передать `Map` с ключом `env` для URL конфигурации и необязательным `queueTransport` для Worker |

В `options` можно передать собственный `bootstrap`. Такой вариант пригодится, если вы [зарегистрировали новый компонент](../guides/components.md).

## Что делать после запуска

- `editor.destroy()` закрывает редактор и освобождает его ресурсы. Возвращает `true` при первом закрытии, `false` при повторном.
- `editor.onDestroy(callback)` регистрирует функцию очистки и возвращает функцию отмены регистрации.
- `editor.theme` даёт менеджер темы этого окна.

- `frame.getChildComponents()` возвращает прямых детей окна. Для работы с ними используйте методы конкретного компонента, например [группы вкладок](../components/tabs.md).
- `frame.toConfig()` собирает [снимок конфигурации](../guides/state.md).
- `config.getJsonObject()` возвращает исходные настройки запуска. Для просмотра изменений используйте снимок окна.
- `config.getLayoutDiagnostics()` показывает ошибки структуры и предупреждения о [командах интерфейса](config.md).
- `bus.getSender().sendMessage(message)` отправляет [сообщение](../guides/messages.md).
- `bus.getPluginInstanceResolver().resolve(target)` находит участника по адресу. У зарегистрированного через адаптер компонента метод `getComponent()` даёт сам компонент. У внешнего плагина есть собственный API.
- `bus.getDeferredPluginRuntime()` даёт доступ к состоянию [лениво загружаемых плагинов](../guides/lazy-plugin.md). Вызовите `getByInstanceId(instanceId)` для проверки активации, `getBufferedMessages(target)` для просмотра ожидающих сообщений и `getBufferedSummary(target)` для счётчиков.

## Очередь, журнал и повтор

Здесь `bus` — экземпляр шины, который вернул запуск приложения. В `Yoomount.bus` собраны функции, которым можно передать эту шину или журнал.

| Вызов | Результат |
| --- | --- |
| `Yoomount.bus.createJobMessage(name, {family, room, meta})` | Создаёт сообщение с `head: "job"` и полем `body`. Отправка выполняется отдельно |
| `bus.registerPlugin(plugin)`, `bus.unregisterPlugin(plugin)` | Подключают и отключают экземпляр. [Как тип плагина влияет на подписки](../guides/rooms.md) |
| `bus.observeMessages(listener)` | Передаёт копии сообщений `{phase, ts, payload}` на этапах `send` и `dispatch` независимо от записи макроса. Возвращает функцию отписки. [Пример](../guides/devtools.md) |
| `bus.getMessageDiagnostics(message.body).routeSummary` | Проверяет маршрут без отправки. Для команды смотрите `owner`, для факта или события — `subscriberCount` и `deliveryScopes` |
| `config.getQueueTransportConfig()` | Настройки выбранной [очереди](../guides/queue.md) |
| `bus.getDispatchErrorLog()` | Последние ошибки обработки сообщений |
| `bus.setRecorderConfig(options)` | Заменяет настройки записи у запущенной шины. Аргумент `null` останавливает запись и оставляет журнал в памяти |
| `bus.getRecordReplayLog(key)` | Массив записей или `null`. Если `logKey` не задан, вызовите без аргументов |
| `bus.ensureRecordReplayLog(key)` | Возвращает массив, создавая пустой журнал при первом обращении |
| `Yoomount.bus.getBusTraceChain(records, correlationId)` | Цепочка связанных сообщений или `null` |
| `Yoomount.bus.createBusReplayPreflight(bus, records, options)` | Проверяет серию без отправки. Смотрите `ok`, `replayableCount`, `skipped`, `missingHandlers` и `validationErrors` |
| `await Yoomount.bus.replayBusRecords(bus, records, options)` | Возвращает `ok`, `preflight`, `replayedCount` и `replayedNames`. Если проверка не прошла, число отправленных команд равно нулю |

Для обновления списка шагов во время записи передайте функцию `onRecord` в `bus.setRecorderConfig` вместе с остальными параметрами записи. В [примере с вкладками](../../examples/replay/main.js) автоматическое сохранение выключено через `store: false`. Функция `onRecord` сама добавляет шаг в журнал, если пользователь выбрал другую вкладку.

Для проверки и повтора можно опустить `options` и взять [настройки запуска](config.md) или передать одни и те же параметры обоим вызовам. Для разбора причин смотрите [журнал одного клика](../guides/messages.md), для автоматизации — [запись и повтор серии](../guides/replay.md).

## Одна модель для нескольких компонентов

Для своих данных можно унаследовать класс `Yoomount.components.AbstractModel`. Представления на основе `Yoomount.components.ComponentUI` получают доступ к данным через компонент. В [примере с температурой](../guides/shared-model.md) у двух графиков разные UI и один объект модели.

| Метод `AbstractModel` | Что происходит |
| --- | --- |
| `model.addStateChangedListener(listener)` | Подписывает объект с методом `stateChanged(event)`. Повторное добавление того же объекта сохраняет одну подписку |
| `model.fireStateChanged()` | Синхронно уведомляет подписчиков. Вызовите после изменения данных. `event.getSource()` вернёт модель |
| `model.removeStateChangedListener(listener)` | Снимает подписку. Передайте тот же объект, который зарегистрировали |
| `model.getStateChangedListenerCount()` | Возвращает текущее число подписчиков |

У собственного представления `getBuiltinRoleTemplate()` задаёт исходную разметку, а `transform(component)` обновляет её из модели. Для обработчиков DOM предусмотрены парные методы `installDomListeners(component)` и `uninstallDomListeners(component)`. Подписку самого компонента на данные можно связать с его добавлением в документ и удалением через `addDocumentChangedListener({insert, remove})`.

## Перетаскивание своих компонентов

Подключите наследника `Yoomount.components.DraggableProgram` к перемещаемому элементу через `setDraggableProgram`. На стороне контейнера зарегистрируйте наследника `Yoomount.components.DropZoneProgram` через `setDropZoneProgram`. Функция `Yoomount.components.createDndTemplateDiagnostics(component)` поможет сверить программы с разметкой.

[Пример с лентой слайдов](../guides/custom-dnd.md) · [Методы, аргументы и состояния DnD](dnd.md)

## Темы и расположение компонентов

| Вызов | Результат |
| --- | --- |
| `Yoomount.theme.createDataRoleTemplate(options)` | Шаблон, собранный по значениям `data-ym-role` |
| `Yoomount.theme.createRoleTemplate(options)` | Шаблон с готовыми CSS-селекторами |
| `Yoomount.theme.diagnoseRuntimeThemeConfig(settings)` | Проверка раздела `theme` в объекте запуска. В браузере проверяет и разметку |
| `Yoomount.theme.ThemeManager.getInstance()` | Общий менеджер шаблонов |
| `container.getChildrenInRole(role)` | Дочерние компоненты в выбранной роли |
| `container.getRoleTarget(role)` | DOM-элемент, соответствующий роли у этого экземпляра |
| `component.setRoleTemplate(template)` | Замена шаблона экземпляра. Передайте `null`, чтобы вернуться к теме |

[Создание темы](../guides/themes.md) · [Размещение детей](../guides/theme-layout.md) · [Поля шаблона и роли Studio](templates.md)

## Разделы Yoomount

| Раздел | Основные точки входа |
| --- | --- |
| `app` | Запуск и создание приложения |
| `bootstrap` | `PlatformBootstrap`, `ComponentFactory`, `RuntimeConfig`, `StaticConfigProvider`, `JsonUrlConfigProvider` |
| `components` | `Frame`, `TabbedPane`, `SplitPane`, `HtmlSurface`, `Slider` и другие [элементы интерфейса](../components/README.md) |
| `bus` | `createJobMessage`, `DomBoundExternalPlugin`, `createBusReplayPreflight`, `replayBusRecords` |
| `theme` | `createDataRoleTemplate`, `createRoleTemplate`, `diagnoseRuntimeThemeConfig`, `getRuntimeThemePackNames` |
| `planning` | `PlanRequestBuilder`, `PlanValidator` и `PlanExecutor` для описания, проверки и выполнения последовательности действий |

Точный набор экспортов текущей версии можно увидеть в браузере через `Object.keys(Yoomount.components)`. Для сверки с исходным кодом открывайте [точки входа](../../src/public/).

## Файлы поставки

| Файл | Назначение |
| --- | --- |
| `dist/yoomount.js` | Браузерная сборка, создающая `window.Yoomount` |
| `dist/yoomount.mjs` | ES-модуль для браузера и сборщиков |
| `dist/yoomount.css` | Оформление компонентов Studio |
| `dist/queue-worker.js` | Необязательный обработчик очереди для `Worker` |
| `dist/devtools/` | Необязательная [панель диагностики](../guides/devtools.md). Копируйте каталог целиком |
| `types/`, `dist/yoomount.schema.json`, `dist/plugin.schema.json` | [Типы и проверка JSON](../guides/types.md) |

В проекте со сборщиком используйте `import {app} from "yoomount"` и `import "yoomount/yoomount.css"`. Для Worker предусмотрен путь `yoomount/queue-worker.js`. [Подробнее о подключении](../getting-started.md).
