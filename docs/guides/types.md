# Подсказки для конфигурации редактора

При создании редактора легко перепутать `activeContextId` с `instanceId` или написать `"55"` вместо числа. Установленный [пакет Yoomount](../getting-started.md) содержит типы для JavaScript и TypeScript, а также две схемы для JSON. Никаких расширений самой библиотеки для них подключать не нужно.

## В обычном JavaScript

Если редактор поддерживает JSDoc, укажите тип рядом с настройками. Начните вводить имя компонента после `component`. Когда выберете `Slider`, в `state` появятся подсказки для `min`, `max`, `step` и `value`.

```js
// @ts-check
/** @type {import("yoomount").YoomountConfig} */
const settings = {
    layout: {children: [
        {component: "Slider", role: "center", state: {value: 55, step: 5}}
    ]}
};
```

Поменяйте число на строку. Редактор покажет ошибку до запуска приложения.

## В TypeScript

Используйте `satisfies`, чтобы проверить данные и сохранить точный тип объявленного объекта.

```ts
import {app, components, type YoomountConfig} from "yoomount";
import "yoomount/yoomount.css";

const settings = {
    layout: {children: [
        {component: "ProgressBar", role: "center", state: {value: 55}}
    ]}
} satisfies YoomountConfig;

const {frame} = await app.startYoomountApp(settings);
const [child] = frame.getChildComponents();
if (child instanceof components.ProgressBar) child.setValue(80);
```

Свой компонент зарегистрируйте в двух местах. Объявление расширяет список имён для TypeScript. Фабрика объясняет приложению, какой класс создать при запуске.

```ts
import {app, bootstrap, components, type YoomountConfig} from "yoomount";

declare module "yoomount" {
    interface ComponentStates {
        ZoomControl: {step?: number};
    }
}

class ZoomControl extends components.Slider {}
const componentFactory = new bootstrap.ComponentFactory({ZoomControl});
const editor = app.createYoomountApp({
    bootstrap: new bootstrap.PlatformBootstrap({componentFactory})
});

const config = {
    layout: {children: [{component: "ZoomControl", role: "center", state: {step: 5}}]}
} satisfies YoomountConfig;

await editor.start(config);
```

В [руководстве по компонентам](components.md) добавим к этому ползунку собственную логику. Объявления пакета охватывают основной [публичный API](../reference/api.md) и точки расширения из руководств. Экспериментальные экспорты могут не иметь подробных типов.

## Если настройки живут в JSON

Для файла `editor.json` рядом с каталогом `node_modules` укажите расположение схемы. Путь отсчитывается от самого JSON.

```json
{
  "$schema": "./node_modules/yoomount/dist/yoomount.schema.json",
  "layout": {
    "children": [
      {"component": "ProgressBar", "role": "center", "state": {"value": 55}}
    ]
  }
}
```

Для JSON-манифеста плагина есть отдельный файл `./node_modules/yoomount/dist/plugin.schema.json`. Обе схемы создаются и в `dist/` при запуске `npm run build` из исходников.

Схема окна описывает компоненты стандартной фабрики. Если у вашего проекта есть собственные компоненты, для них удобно использовать расширение `ComponentStates` в TypeScript. Схема проверяет форму данных. Совпадение адресов плагинов и наличие нужного места в выбранной теме проверяет [диагностика приложения](../troubleshooting.md).
