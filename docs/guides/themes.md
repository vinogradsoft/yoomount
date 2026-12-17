# Как создать свою тему

Допустим, вы делаете приложение для чтения. Днём нужна светлая страница, вечером — тёмная. На телефоне настройки должны помещаться под обложкой. А процент прочитанного хочется показывать крупно, над полосой прогресса.

У этих задач разные решения.

| Что хочется изменить | С чего начать |
| --- | --- |
| Палитру, шрифт, размеры, отступы | Подключите свой CSS после стилей Studio |
| Порядок колонок или положение уже готовой панели | Опишите сетку родителя в CSS, добавьте правило для узкого экрана |
| Разметку самого индикатора | Замените `theme.templates.ProgressBar` |
| Место, в которое попадают дочерние компоненты | Опишите области в [шаблоне родителя](theme-layout.md) |
| Один экземпляр среди нескольких одинаковых панелей | Укажите `roleOverrides` у нужного контейнера или вызовите `setRoleTemplate` |

Откройте [«Индикатор готовности»](../../examples/custom-theme/) для небольшого примера. Если интересует компоновка всего окна, переходите к [«Теме окна»](theme-layout.md). Там можно сравнить перестановку через CSS и замену шаблона.

## Начните с палитры

Подключите стили на странице в нужном порядке.

```html
<link rel="stylesheet" href="./dist/yoomount.css">
<link rel="stylesheet" href="./reader.css">
```

В `reader.css` задайте цвета на `body`, чтобы окно и его дети унаследовали значения.

```css
body {
    --bg-body: #181d29;
    --bg-editor: #282e3c;
    --text: #eef1f6;
    --text-soft: #bdc6d8;
    --text-active: #ffffff;
    --accent: #a4efd3;
}
body.light {
    --bg-body: #f5f5f1;
    --bg-editor: #ffffff;
    --text: #172b35;
    --text-soft: #465a67;
    --text-active: #12212b;
    --accent: #096c5c;
}
```

Теперь для смены палитры достаточно `document.body.classList.toggle("light")`. Чтобы изменить только одну панель, задайте переменные на её корне. В [стилях Studio](../../src/themes/studio/style.css) можно найти, какие переменные читает конкретный элемент. Например, `--accent` задаёт цвет ползунка, у полосы прогресса свой фон. В [примере](../../examples/theme-layout/reader.css) для неё есть отдельное правило.

Если приложение загружает оформление из конфигурации, дополнительную таблицу стилей можно подключить через `styles.css` в корне настроек.

```json
{
  "styles": {
    "css": [{"rel": "stylesheet", "href": "./reader.css"}]
  }
}
```

Yoomount создаст `link` в `head`. Путь считается относительно страницы. Подключайте файл одним способом, иначе получите две ссылки на него. Стили внутри `HtmlSurface` живут в отдельном документе. Посмотрите, как [афиша](../../examples/layout/poster.html) задаёт собственную палитру.

## Замените шаблон одного компонента

Поставим процент над полосой. Вставьте код вместо запуска приложения на [первой странице](../../README.md). Встроенные классы Studio сохранят оформление шкалы.

```js
const meter = Yoomount.theme.createDataRoleTemplate({
    html: `<section class="meter" data-ym-role="progress-bar-root" aria-label="Подготовка книги">
        <strong>Подготовка книги</strong>
        <output data-ym-role="progress-bar-label"></output>
        <div class="studio-progress-bar__track" data-ym-role="progress-bar-track">
            <div class="studio-progress-bar__value" data-ym-role="progress-bar-value"></div>
        </div>
    </section>`,
    roles: {
        label: "progress-bar-label",
        track: "progress-bar-track",
        value: "progress-bar-value"
    },
    requiredRoles: ["progress-bar-root", "label", "track", "value"]
});

const settings = {
    theme: {templatePack: "studio", templates: {ProgressBar: meter}},
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 40}}]}
};
const {frame} = await Yoomount.app.startYoomountApp(settings);
const [progress] = frame.getChildrenInRole("center");
```

Добавьте в `reader.css` правила для новой обёртки.

```css
.meter {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 1rem;
    margin: auto;
    width: min(28rem, 85vw);
}
.meter [data-ym-role="progress-bar-track"] { grid-column: 1 / -1 }
.meter [data-ym-role="progress-bar-value"] { background: var(--accent) }
```

Вызовите `progress.setValue(75)` в том же модуле. Подпись, ширина заполнения и `aria-valuenow` обновятся вместе. В [примере с кнопкой](../../examples/custom-theme/main.js) процент меняется по нажатию.

Здесь `label`, `track` и `value` — внутренние части индикатора. Представление знает, куда записать текст и какой элемент растянуть. А `center` принадлежит родителю. По этой роли окно находит место, в которое нужно вставить индикатор целиком.

## Соберите тему из нескольких шаблонов

Вынесите разметку в отдельный модуль, когда несколько экранов используют одни и те же компоненты. В [примере с книгой](../../examples/theme-layout/) файлы разделены по назначению.

- [theme.js](../../examples/theme-layout/theme.js) задаёт HTML окна, панели и ползунка и указывает места для детей.
- [reader.css](../../examples/theme-layout/reader.css) задаёт цвета, ширину колонок, интервалы и переход на одну колонку.
- [main.js](../../examples/theme-layout/main.js) описывает дерево компонентов, начальные значения и связь ползунков с обложкой.

В `theme.templatePack` укажите `"studio"`, если хотите начать с поставляемого набора. В `theme.templates` перечислите собственные шаблоны по типу компонента. Каждый из них **целиком заменяет** шаблон этого типа. Если индикатору нужны три внутренних элемента, сохраните все три. Для типов без замены доступны их встроенные шаблоны. Файл CSS подключается отдельно.

## Проверьте тему до запуска

Вставьте проверку между созданием `settings` и запуском приложения.

```js
const result = Yoomount.theme.diagnoseRuntimeThemeConfig(settings);
if (!result.healthy) {
    console.table(result.issues);
    throw new Error(result.issues[0].message);
}
```

Для эксперимента уберите атрибут `data-ym-role="progress-bar-value"` из HTML. В браузере проверка укажет на отсутствующую роль. Верните атрибут и попробуйте переместить `output` под шкалу. Сохранив роль, вы сохраните обновление текста.

Проверка видит указанные маркеры и селекторы. Размеры областей, размещение каждого ребёнка и обработку ввода проверьте в работающем окне. При замене вкладок и панелей сохраните также [области захвата и приёма](custom-dnd.md).

[Как расположить детей в окне](theme-layout.md) · [Поля шаблона и роли компонентов](../reference/templates.md)
