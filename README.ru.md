<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/yoomount-dark.svg">
  <img src="docs/assets/brand/yoomount.svg" alt="Yoomount" width="292">
</picture>

[![CI](https://github.com/vinogradsoft/yoomount/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vinogradsoft/yoomount/actions/workflows/ci.yml)
[![ISC](https://img.shields.io/badge/license-ISC-2015ff)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-types_included-3178c6)](types/index.d.mts)

[English](README.md) · **Русский**

**Yoomount** — библиотека на JavaScript для редакторов, которые работают в браузере. Вкладки, разделители, панели и перетаскивание уже есть в Yoomount. Вы решаете, что открывать в каждой вкладке и как инструменты будут работать вместе.

[Документация](https://vinogradsoft.github.io/yoomount/) · [15 интерактивных примеров](https://vinogradsoft.github.io/yoomount/examples/) · [Первый редактор](docs/getting-started.md) · [Компоненты](docs/components/README.md) · [Справочник](docs/reference/api.md)

Чтобы попробовать [кандидат в релиз Yoomount 2](https://www.npmjs.com/package/yoomount/v/2.0.0-rc.0), установите пакет в своём приложении и [подключите модуль и стили](#если-вы-используете-сборщик).

```sh
npm install yoomount@next
```

Команда `npm install yoomount` по-прежнему устанавливает версию 1.x. Перед обновлением посмотрите, [что изменилось в подключении стилей, импортах и запуске](docs/guides/migration.md).

![В редакторе афиши слева открыт макет выставки «Орбиты», справа видны свойства выбранного заголовка](docs/assets/editor.png)

На снимке работает [редактор афиши](examples/layout/). Нажмите на планету, замените `coral` на `mint` в поле «Цвет» и нажмите **Set**. Планета изменит цвет. Панель свойств и холст обмениваются сообщениями, поэтому их можно перемещать независимо друг от друга.

## Посмотреть в браузере

Чтобы запустить примеры локально, выполните две команды в корне репозитория. Для разработки подойдёт Node.js 22.22.2+ в ветке 22 или 24.15+ в ветке 24, с npm.

```sh
npm ci
npm run dev
```

Откройте адрес из строки `Loopback` в терминале. Сервер сам выберет свободный порт. В [каталоге](examples/README.md) 15 примеров. Для [сайта документации](site/README.md) запустите `npm run docs:dev` из корня проекта и откройте адрес из строки `Local`. На сайте можно переключить язык статьи, запустить демо и посмотреть код.

Отдельный [стенд IDE](playground/README.md) проверяет перенос и разделение вкладок с Monaco. Эта зависимость нужна только для разработки и в пакет библиотеки не входит.

## Добавить в свою страницу

Выполните `npm run build` и скопируйте `dist/yoomount.js` и `dist/yoomount.css` в папку `dist` вашего сайта. Рядом с папкой сохраните этот файл как `index.html` и откройте страницу через локальный HTTP-сервер.

```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<title>Моя записная книжка</title>
<link rel="stylesheet" href="./dist/yoomount.css">
<body>
<div id="notebook" style="height: 360px"></div>
<script src="./dist/yoomount.js"></script>
<script type="module">
    const tabs = {
        component: "TabbedPane",
        role: "center",
        runtime: {
            pluginId: "Notebook",
            instanceId: "notebook",
            transport: {accept: {
                TABBED_PANE_SELECT_TAB: {family: "command"},
                TABBED_PANE_CLOSE_TAB: {family: "command"},
                TABBED_PANE_MOVE_TAB: {family: "command"}
            }}
        },
        state: {
            activeContextId: "draft",
            contexts: [
                {contextId: "draft", title: "Черновик"},
                {contextId: "notes", title: "Заметки"}
            ]
        }
    };
    const editor = await Yoomount.app.mount("#notebook", {layout: {children: [tabs]}});
</script>
</body>
</html>
```

Появятся две пустые вкладки. Переключитесь на «Заметки» и перетащите их влево. В [следующем шаге](docs/getting-started.md) добавим на вкладки содержимое.

Для освобождения ресурсов вызовите `editor.destroy()` перед удалением блока со страницы. В [примере с двумя книжками](examples/embedded/) видно, как запомнить состояние через `editor.frame.toConfig()` и восстановить его при следующем открытии.

## Если вы используете сборщик

После установки `yoomount@next` подключите модуль и стили в точке входа приложения. В пакет входят [типы TypeScript и схемы JSON](docs/guides/types.md). Для работы библиотеки не нужны дополнительные пакеты.

```js
import {app} from "yoomount";
import "yoomount/yoomount.css";

const editor = await app.mount("#workspace", {
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
});
```

Задайте высоту элементу `#workspace`. Каждый редактор получает свою шину, тему и обработчики перетаскивания.

## Что можно собрать

- [Интеграция с JavaScript, React и Vue](docs/guides/frameworks.md). Встройте редактор в приложение и освободите его ресурсы при смене страницы.
- [Панель DevTools](docs/guides/devtools.md). Выберите компонент, найдите подписчиков в комнате и проследите путь команды от отправки до результата.
- [Редактор с панелью свойств](docs/guides/poster.md). Разделите окно на две части и свяжите выбор на холсте с инспектором.
- [Макрос для редактора](docs/guides/replay.md). Запишите переходы по вкладкам и повторите их с [локальной очередью или Worker](docs/guides/queue.md).
- [Плагин со счётчиком слов](docs/guides/plugins.md). Подключите свой интерфейс и сохраните текст при повторном подключении.
- [Сеть метеостанций](docs/guides/rooms.md). Свяжите плагины через шину и выберите, кто получит сообщение из каждой комнаты.
- [Карту с ленивой загрузкой плагина](docs/guides/lazy-plugin.md). Отправьте точки маршрута через Worker, пока код для расчёта пути ещё загружается.
- [Собственный компонент](docs/guides/components.md). Добавьте ползунку масштаба кнопку сброса.
- [Два графика на одной модели](docs/guides/shared-model.md). Исправьте одно показание и посмотрите, как оба представления обновляются по подписке.
- [Ленту слайдов](docs/guides/custom-dnd.md). Настройте захват, покажите место вставки и закрепите обложку.
- [Программу кинофестиваля](docs/guides/dnd-conversion.md). Перетащите фильм из каталога и создайте сеанс из двух полей карточки.
- [Свою тему](docs/guides/themes.md). Замените разметку индикатора и [расположите панели в окне](docs/guides/theme-layout.md).

[Стабильность API](docs/reference/stability.md) · [Вся документация](docs/README.md) · [Разработка библиотеки](CONTRIBUTING.md) · [История изменений](CHANGELOG.md) · [Безопасность](SECURITY.md) · [Лицензия ISC](LICENSE)
