# Как тема размещает дочерние компоненты

В окне для чтения есть обложка, шкала и два ползунка. На ноутбуке удобно держать настройки справа, на телефоне — под обложкой. Ещё один вариант — перенести саму шкалу к ползункам. Где менять CSS, а где трогать шаблон?

Запустите `npm run dev` и откройте [«Тема окна»](../../examples/theme-layout/). Измените процент прочитанного и попробуйте оба переключателя.

![Шкала под обложкой, настройки справа. Под окном видно, какие роли и узлы выбраны для каждого компонента](../assets/theme-layout.png)

- **Панель снизу** меняет сетку CSS. Строка `Frame.right → reader-tools` остаётся прежней. При ширине окна до 680 пикселей панель сама уходит вниз.
- **Шкала под настройками** меняет шаблон окна. В строке `ProgressBar` вместо `book-progress` появляется `tools-progress`. Значение шкалы сохраняется.

## Как прочитать одну строку

Возьмём `Frame.right → reader-tools`. Родитель панели — окно `Frame`. В конфигурации у панели стоит `role: "right"`. Окно ищет ключ `right` в **своём** шаблоне, получает селектор `[data-ym-role="reader-tools"]` и вставляет панель в найденный элемент. Место этого элемента на экране определяет CSS.

В HTML при этом можно встретить ещё и `role="progressbar"`. Это роль для средств доступности. За размещение шкалы в Yoomount отвечают поле `role` в настройках и селектор родителя.

Та же схема работает уровнем ниже. Теперь панель сама выступает родителем.

| Дочерний компонент | Кто выбирает место | `role` в конфигурации ребёнка | `data-ym-role` в HTML родителя |
| --- | --- | --- | --- |
| Шкала `ProgressBar` | `Frame` | `center` | `book-progress` |
| Панель `TopBar` | `Frame` | `right` | `reader-tools` |
| Оба ползунка `Slider` | `TopBar` | `controls` | `reader-fields` |

У ползунков одна роль. Внутри `reader-fields` сначала появится «Прочитано», затем «Оттенок», в порядке массива `children`. Имя `controls` мы выбрали сами. Оно имеет смысл только для этой панели.

## 1. Соберите дерево

Ниже — упрощённая версия примера. Возьмите [страницу с подключёнными JS и CSS](../../README.md) и поместите следующие три фрагмента JavaScript по порядку в её `<script type="module">` вместо кода запуска.

```js
const layout = {
    children: [
        {component: "ProgressBar", role: "center", state: {value: 42}},
        {component: "TopBar", role: "right", children: [
            {component: "Slider", role: "controls", state: {label: "Прочитано, %", value: 42}},
            {component: "Slider", role: "controls", state: {label: "Оттенок, °", max: 360, value: 191}}
        ]}
    ]
};
```

Само окно создаётся при запуске. Его дети лежат в `layout.children`. Дети панели лежат в `children` у `TopBar`. Если положить ползунок рядом с панелью, искать `controls` будет уже окно.

## 2. Оставьте в HTML места для детей

```js
const {createDataRoleTemplate} = Yoomount.theme;

function readerFrame(progressTarget) {
    return createDataRoleTemplate({
        html: `<main class="reader" data-ym-role="frame-root">
            <section>
                <h1>Север</h1>
                <div data-ym-role="book-progress"></div>
            </section>
            <aside>
                <div data-ym-role="reader-tools"></div>
                <div data-ym-role="tools-progress"></div>
            </aside>
        </main>`,
        roles: {center: progressTarget, right: "reader-tools"},
        defaultRole: "center",
        requiredRoles: ["frame-root", "book-progress", "tools-progress", "reader-tools"]
    });
}

const toolbar = createDataRoleTemplate({
    html: `<section data-ym-role="top-bar-root">
        <h2>Настройки книги</h2>
        <div data-ym-role="reader-fields"></div>
    </section>`,
    roles: {controls: "reader-fields"},
    defaultRole: "controls"
});
```

В `roles` слева записано имя, которое знает родитель. Справа у `createDataRoleTemplate` стоит значение атрибута `data-ym-role`. Функция сама превращает его в CSS-селектор. В [обычном объекте или JSON](../reference/templates.md) справа пишут уже готовый селектор.

Для шкалы оставлены две пустые области. Аргумент `progressTarget` выбирает одну из них. Так можно изменить место вставки, сохранив роль `center` у шкалы. Оба узла принадлежат окну. Даже под настройками шкала останется дочерним компонентом `Frame`.

**В конфигурации каждому ребёнку нужен непустой `role`.** Значение `defaultRole` пригодится при добавлении из JavaScript, например `frame.add(new Yoomount.components.ProgressBar())`. В этом случае обычный контейнер подставит `center`. При чтении `children` пропущенную роль обнаружит проверка конфигурации ещё до создания окна.

## 3. Подключите тему

```js
const theme = {
    templatePack: "studio",
    templates: {Frame: readerFrame("book-progress"), TopBar: toolbar}
};
const settings = {name: "Reader", theme, layout};
const report = Yoomount.theme.diagnoseRuntimeThemeConfig(settings);
if (!report.healthy) throw new Error(report.issues[0].message);

const {frame} = await Yoomount.app.startYoomountApp(settings);
const [progress] = frame.getChildrenInRole("center");
const [tools] = frame.getChildrenInRole("right");
const [read, hue] = tools.getChildrenInRole("controls");
read.getModel().addStateChangedListener({
    stateChanged() { progress.setValue(read.getValue()); }
});
hue.getModel().addStateChangedListener({
    stateChanged() { document.body.style.setProperty("--accent", `hsl(${hue.getValue()} 70% 65%)`); }
});
```

Ключ `Frame` обозначает тип компонента. Имя приложения `Reader` можно менять. Для `ProgressBar` и `Slider` здесь используются шаблоны Studio. В [полной теме](../../examples/theme-layout/theme.js) есть ещё своя разметка ползунка.

## 4. Расположите области на странице

Подключите эти правила после `yoomount.css`. Здесь цвет ползунков меняет вторая настройка. В [полном примере](../../examples/theme-layout/main.js) она меняет оттенок обложки.

```css
body { --accent: hsl(191 70% 65%) }
.reader {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 18rem;
    gap: 1rem;
    height: 100%;
    overflow: auto;
    padding: 1rem;
}
.reader > * { min-width: 0; min-height: 0; overflow: auto }
[data-ym-role="reader-fields"] { display: grid; gap: 1rem }
[data-ym-role="tools-progress"]:not(:empty) { margin-top: 1rem }

@media (max-width: 680px) {
    .reader { grid-template-columns: minmax(0, 1fr); align-content: start }
}
```

У сетки два прямых потомка, `section` и `aside`. На широком экране первый получает свободную ширину, второй занимает `18rem`. На узком экране оба попадают в одну колонку. При этом `tools.getRole()` по-прежнему вернёт `"right"`.

Yoomount добавляет корневое окно в `body`, а стили Studio по умолчанию выключают прокрутку страницы. В примере высота сетки задана явно. `minmax(0, 1fr)` позволяет первой колонке сжиматься, даже если внутри широкая таблица. Если редактор вложен в несколько flex- или grid-контейнеров, проверьте `min-width` и `min-height` у каждого из них. Выберите область, внутри которой пользователь будет прокручивать содержимое.

## Как перенести шкалу во время работы

Добавьте после запуска следующий фрагмент. Теперь шкала должна появиться под ползунками.

```js
frame.setRoleTemplate(readerFrame("tools-progress"));
```

Представление перестроит корневой элемент окна и разложит существующих детей по их ролям. Проверьте `progress.getValue()` и `progress.getRole()`. Попробуйте снова изменить процент. Чтобы вернуть шаблон из темы, вызовите `frame.setRoleTemplate(null)`.

При смене шаблона заново получайте ссылки на его внутренние элементы. Например, сохранённая до переключения ссылка на `aside` теперь указывает на старый узел. В примере подписка привязана к модели ползунка, поэтому продолжает работать.

## Как изменить одно место в конфигурации

Допустим, для одного окна шкала всегда должна быть под настройками. Вставьте эту строку **перед запуском** из шага 3.

```js
layout.roleOverrides = {center: '[data-ym-role="tools-progress"]'};
```

У `roleOverrides` приоритет выше, чем у селектора из шаблона. Теперь все дети окна с ролью `center` попадут в `tools-progress`, даже если в теме выбран `book-progress`. Для вложенного контейнера поместите `roleOverrides` рядом с его собственным `children`. Указывайте селектор внутри этого контейнера.

Такой выбор попадёт в `frame.toConfig().layout.roleOverrides`. Переключённый через `setRoleTemplate` шаблон и CSS-классы страницы автоматически в снимок не попадут. Если хотите запомнить их, сохраните выбранный вариант темы вместе с [настройками редактора](state.md).

## Если панель оказалась не там

Проверьте путь от дерева к DOM. Этот код выполняется после шага 3.

```js
const [panel] = frame.getChildrenInRole("right");
const target = frame.getRoleTarget("right");
const fields = panel.getRoleTarget("controls");
console.log(target?.contains(panel.getHtml().get()));
console.log(fields?.children.length);
```

Ожидаются `true` и `2`. Если в дереве нет панели, проверьте вложенность `children`. Если панель есть, но не видна, проверьте её селектор, размеры и прокрутку. В [справочнике шаблонов](../reference/templates.md) разобраны приоритеты и ошибки. Для перемещения границы мышью пригодится [SplitPane](../components/layout.md).
