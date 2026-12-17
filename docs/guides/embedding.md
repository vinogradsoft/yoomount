# Две записные книжки на одной странице

Представьте страницу путешествий. Вверху остаются шапка сайта и поиск, а под ними читатель открывает две книжки с заметками. Меняет вкладку в одной, вторую оставляет для сравнения. Закрывает первую, и рядом снова есть место для нового маршрута.

В [примере с двумя книжками](../../examples/embedded/) выберите «Маршрут» у Белого моря. Закройте книжку, откройте снова и повторите с выключенным флажком запоминания. «Алтай» останется на той же вкладке. Разберём, где хранится это различие.

## Выделите место на странице

`app.mount` принимает DOM-элемент или CSS-селектор. Элемент должен быть в текущем документе и иметь высоту. Если вы используете сетку или flex, задайте также `min-width: 0`, чтобы длинный заголовок вкладки не растягивал всю страницу.

```html
<link rel="stylesheet" href="./dist/yoomount.css">
<article>
  <h2>Белое море</h2>
  <div id="notebook" style="height: 360px; min-width: 0"></div>
  <button id="close" type="button">Закрыть</button>
</article>
<script type="module">
  import {app} from "./dist/yoomount.mjs";

  const editor = await app.mount("#notebook", {
    layout: {children: [{
      component: "TabbedPane", role: "center",
      runtime: {
        pluginId: "Tabs", instanceId: "notes",
        transport: {accept: {
          TABBED_PANE_SELECT_TAB: {family: "command"},
          TABBED_PANE_MOVE_TAB: {family: "command"}
        }}
      },
      state: {contexts: [
        {contextId: "journal", title: "Дневник", closable: false},
        {contextId: "route", title: "Маршрут", closable: false}
      ]}
    }]}
  });

  document.querySelector("#close").onclick = () => editor.destroy();
</script>
```

Редактор помещает собственный корневой элемент внутрь контейнера. При закрытии заголовок, кнопка и прежнее содержимое контейнера сохранятся. Для редактора на всю страницу по-прежнему подходит [`app.startYoomountApp`](../getting-started.md).

## Почему у двух книжек могут совпадать адреса

В [конфигурации](../../examples/embedded/pages.js) у обеих групп один и тот же адрес `Tabs / notes`. Каждый вызов `mount` создаёт отдельную шину, очередь, менеджер темы и обработчик перетаскивания. Перетащите «Маршрут» перед «Дневником» в книжке «Алтай». В «Белом море» порядок останется прежним.

У выбора и перемещения разные команды. Клик по заголовку отправляет `TABBED_PANE_SELECT_TAB`, перетаскивание — `TABBED_PANE_MOVE_TAB`. Обе команды указаны в `runtime.transport.accept`. Если разрешите закрывать отдельные вкладки, добавьте туда и [команду закрытия](../components/tabs.md) `TABBED_PANE_CLOSE_TAB`.

Для каждой книжки можно задать свой HTML вкладки через `editor.theme.setTemplate`. Это обычный DOM. Стили страницы, глобальные правила CSS плагинов и загруженный в окно код остаются общими. Ограничивайте свои селекторы контейнером. Если обе книжки должны показывать одну температуру, передайте им [общую модель](shared-model.md) явно.

## Решите, что переживёт закрытие

```js
let snapshot;
let editor;

async function openBook(host, initialConfig) {
    editor = await app.mount(host, snapshot ?? initialConfig);
}

function closeBook(remember) {
    if (!editor) return;
    snapshot = remember ? editor.frame.toConfig() : undefined;
    editor.destroy();
    editor = undefined;
}
```

Здесь снимок живёт до перезагрузки страницы. Берите его **до** закрытия. [Снимок окна](state.md) сохраняет порядок и выбор вкладок. Текст из модели вашего плагина сохраняйте отдельно. В [примере](../../examples/embedded/main.js) у каждой книжки свои `editor` и `snapshot`.

## Освободите ресурсы

Перед удалением контейнера вызовите `editor.destroy()`. Он снимает обработчики редактора, отключает участников шины и завершает его Worker. Повторный вызов безопасен. Для собственных подписок используйте `onDestroy`.

```js
const timer = setInterval(saveDraft, 30_000);
editor.onDestroy(() => clearInterval(timer));
```

Если страница может закрыться во время загрузки, проверьте после `await`, что окно ещё требуется. Закройте полученный экземпляр, если пользователь уже ушёл. Обработайте и ошибку запуска, например при недоступной конфигурации.

Готовую функцию подключения и примеры очистки при уходе со страницы вы найдёте в руководстве [Yoomount в JavaScript, React и Vue](frameworks.md).

## Посмотрите, что происходит внутри

Для просмотра дерева компонентов и журнала подключите [панель DevTools](devtools.md) к выбранному экземпляру.

По умолчанию редактор не публикует шину и диагностику в `window`. Для локальной разработки передайте отдельный объект. Так даже отладка двух окон остаётся независимой.

```js
const debug = {};
const book = await app.mount("#notebook", config, {debugTarget: debug});
console.log(debug.__YM_BOOTSTRAP_DEBUG__.runtime.getComponentTreeRows());
book.destroy();
```

Для существующего стенда с обычным скриптом можно добавить атрибут `data-yoomount-debug` к `<script src="…/yoomount.js">`. Тогда отладочные ссылки появятся в `window`. При нескольких окнах один такой объект указывает на последний запуск.

[Устройство темы](theme-layout.md) · [Комнаты и маршрутизация](rooms.md) · [Справочник API](../reference/api.md)
