# Как открыть редактор в том же виде

Пользователь растянул панель свойств и поменял порядок вкладок. При следующем открытии ему пригодится последнее расположение. Для этого достаточно сохранить снимок окна.

## Сохранить расположение

В [примере с вкладками](../../examples/basic-editor/main.js) назовите переданный при запуске объект `initialConfig`. Сохраняйте текущее состояние по действию пользователя.

```js
const initialConfig = {layout: {children: [tabs]}};
const key = "notebook.layout.v1";
const saved = localStorage.getItem(key);
const {frame} = await Yoomount.app.startYoomountApp(
    saved ? JSON.parse(saved) : initialConfig
);

function saveLayout() {
    localStorage.setItem(key, JSON.stringify(frame.toConfig()));
}
```

Вызовите `saveLayout()` после перестановки и обновите страницу. Для сброса выполните `localStorage.removeItem("notebook.layout.v1")` и перезагрузите окно. В приложении стоит обработать повреждённый JSON, нехватку места и смену формата конфигурации.

`frame.toConfig()` собирает настройки из компонентов. Если пользователь правил текст внутри `contenteditable` или внешнего редактора, этот текст может жить только в его DOM или модели. Сохраняйте документ отдельно и открывайте его по устойчивому ключу, например `contextData.resourceUri`. Если сам конфиг содержит HTML или данные пользователя, учитывайте это при выборе места хранения.

## Когда нужен журнал команд

Снимок отвечает на вопрос «как выглядит окно сейчас». Для повторения действий нужен журнал. Чтобы попробовать запись, добавьте в конфигурацию запуска секцию `automation` и пометьте нужные команды в `transport.accept` полями `recordable: true` и `replayable: true`.

```js
const automation = {
    recordReplay: {
        presets: [{id: "workspace"}],
        recorder: {enabled: true, mode: "macro-record", allowlistProfile: "session"},
        replay: {allowlistProfile: "session", delayMs: 0}
    }
};
```

Выполните действие через интерфейс, получите `const records = bus.getRecordReplayLog() ?? []` и посмотрите результат `Yoomount.bus.createBusReplayPreflight(bus, records)`. Диагностика помогает заметить отсутствующего получателя до повторной отправки. Для воспроизведения выбранных записей есть `Yoomount.bus.replayBusRecords(bus, records)`. Запускайте его на известных данных с подходящим начальным состоянием. Повтор команды может снова вызвать сохранение или другое действие приложения.

[Команды и подписки](messages.md) · [Параметры запуска](../reference/config.md)
