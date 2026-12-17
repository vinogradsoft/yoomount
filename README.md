# Yoomount

Библиотека на JavaScript для редакторов, которые работают в браузере. Вкладки, разделители, панели и перетаскивание уже есть в Yoomount. Вы решаете, что открывать в каждой вкладке и как инструменты будут работать вместе.

[Первый редактор](docs/getting-started.md) · [Примеры](examples/README.md) · [Компоненты](docs/components/README.md) · [Справочник](docs/reference/api.md)

![В редакторе афиши слева открыт макет выставки «Орбиты», справа видны свойства выбранного заголовка](docs/assets/editor.png)

На снимке работает [редактор афиши](examples/layout/). Нажмите на планету, замените `coral` на `mint` в поле «Цвет» и нажмите **Set**. Планета изменит цвет. Панель свойств и холст обмениваются сообщениями, поэтому их можно перемещать независимо друг от друга.

## Посмотреть в браузере

В корне репозитория выполните две команды. Для разработки подойдёт Node.js 22.22.2+ в ветке 22 или 24.15+ в ветке 24, с npm.

```sh
npm ci
npm run dev
```

Откройте адрес из строки `Loopback` в терминале. Сервер сам выберет свободный порт. В [каталоге](examples/README.md) тринадцать примеров. Отдельный [стенд IDE](playground/README.md) проверяет перенос и разделение вкладок с Monaco.

## Добавить в свою страницу

Выполните `npm run build` и скопируйте `dist/yoomount.js` и `dist/yoomount.css` в папку `dist` вашего сайта. Рядом с папкой сохраните этот файл как `index.html` и откройте страницу через локальный HTTP-сервер.

```html
<!doctype html>
<html lang="ru">
<meta charset="utf-8">
<title>Моя записная книжка</title>
<link rel="stylesheet" href="./dist/yoomount.css">
<body>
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
    await Yoomount.app.startYoomountApp({layout: {children: [tabs]}});
</script>
</body>
</html>
```

Появятся две пустые вкладки. Переключитесь на «Заметки» и перетащите их влево. В [следующем шаге](docs/getting-started.md) добавим на вкладки содержимое.

## Что можно собрать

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

[Вся документация](docs/README.md) · [Разработка библиотеки](CONTRIBUTING.md) · [История изменений](CHANGELOG.md) · [Лицензия ISC](LICENSE)
