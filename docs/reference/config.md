# Поля конфигурации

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
| `layout.runtime` | Адрес и сообщения корневого окна |
| `theme.templatePack` | Набор шаблонов. В проект входит `studio` |
| `theme.templates` | [Индивидуальные шаблоны](../guides/themes.md), ключи совпадают с именами типов |
| `styles.css` | Массив описаний дополнительных ссылок на CSS. Основной CSS удобно подключить в HTML |
| `plugins.catalog` | Адреса манифестов и скриптов |
| `plugins.assembly` | Экземпляры плагинов и правила их активации |
| `automation.recordReplay` | Настройки записи и воспроизведения |

## Компонент в дереве

`component` — имя из фабрики, например `SplitPane`. `role` задаёт место внутри непосредственного родителя. `children` описывает дочерние элементы. В объекте запуска `children` принадлежит `layout`, а внутри узла компонента — самому узлу.

В `state` указывайте поля выбранного компонента. Например, `contexts` для вкладок и `panes` для разделителя. В `runtime` задаются `pluginId`, `instanceId`, `room`, `transport` и `capabilities`. Если задаёте `runtime`, укажите непустой `pluginId`.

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

Worker обслуживает очередь. Компоненты по-прежнему работают со страницей в основном потоке. Для своей конфигурации в памяти используйте `app.createStaticProvider(config, {queueTransport})`.

[Проверка ошибок](../troubleshooting.md) · [API запуска](api.md)
