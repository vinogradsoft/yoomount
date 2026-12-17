# Публичный API браузера

Подключите `dist/yoomount.js` обычным тегом `script`. После загрузки доступен `window.Yoomount`. Все примеры используют этот объект. Исходные модули в `src/` нужны при разработке библиотеки.

## Запуск приложения

```js
const app = Yoomount.app.createYoomountApp();
const {frame, bus, config} = await app.start({
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
});
```

| Метод | Когда пригодится |
| --- | --- |
| `Yoomount.app.startYoomountApp(source, options)` | Создать приложение и сразу запустить его с объектом настроек или поставщиком данных |
| `Yoomount.app.createYoomountApp(options)` | Сначала подготовить способ загрузки конфигурации |
| `app.createStaticProvider(config, options)` | Получить конфигурацию из памяти |
| `app.createUrlProvider({url, queueTransport})` | Загрузить JSON с сервера |
| `app.start(source)` | Получить Promise с объектом `{frame, bus, config}` |
| `app.startDefault()` | Открыть пустое окно с локальной очередью без загрузки демонстрационного проекта |
| `Yoomount.app.startYoomountWithArgs(args)` | Передать `Map` с ключом `env` для URL конфигурации и необязательным `queueTransport` для Worker |

В `options` можно передать собственный `bootstrap`. Такой вариант пригодится, если вы [зарегистрировали новый компонент](../guides/components.md).

## Что делать после запуска

- `frame.getChildComponents()` возвращает прямых детей окна. Для работы с ними используйте методы конкретного компонента, например [группы вкладок](../components/tabs.md).
- `frame.toConfig()` собирает [снимок конфигурации](../guides/state.md).
- `config.getJsonObject()` возвращает исходные настройки запуска. Для просмотра изменений используйте снимок окна.
- `bus.getSender().sendMessage(message)` отправляет [сообщение](../guides/messages.md).
- `bus.getPluginInstanceResolver().resolve(target)` находит участника по адресу. У зарегистрированного через адаптер компонента метод `getComponent()` даёт сам компонент. У внешнего плагина есть собственный API.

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
| `dist/yoomount.css` | Оформление компонентов Studio |
| `dist/queue-worker.js` | Необязательный обработчик очереди для `Worker` |
| `dist/yoomount.js.LICENSE.txt` | Лицензионные уведомления внутри сборки |

Для инструментов сборки определены пути `yoomount/yoomount.css` и `yoomount/queue-worker.js`. Способ копирования статических файлов в каталог сайта зависит от вашего сборщика. Основной браузерный файл подключайте через `script`.
