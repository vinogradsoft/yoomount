const select = "TABBED_PANE_SELECT_TAB";
const changed = "TABBED_PANE_ACTIVE_CONTEXT_CHANGED";
const pages = [
    ["draft", "Черновик", "Орбиты", "Выставка о том, как художники изображают движение планет."],
    ["notes", "Заметки", "Перед открытием", "Проверить свет в зале и выбрать снимок для афиши."],
    ["sources", "Источники", "Материалы к выставке", "Каталог обсерватории и архив эскизов."]
];
const tabs = {
    component: "TabbedPane",
    role: "center",
    runtime: {
        pluginId: "Documents", instanceId: "documents",
        transport: {accept: {[select]: {family: "command"}, TABBED_PANE_MOVE_TAB: {family: "command"}}}
    },
    state: {
        activeContextId: "draft",
        contexts: pages.map(([contextId, title, heading, text]) => ({
            contextId, title, closable: false,
            content: {
                component: "HtmlSurface",
                state: {documentHtml: `<style>
                    body{margin:6%;background:#f8f3df;color:#112f32;font:17px/1.5 system-ui}
                    h1{font:normal clamp(27px,5vw,48px)/1.1 Georgia;margin:0}
                </style><h1>${heading}</h1><p>${text}</p>`}
            }
        }))
    }
};

const app = Yoomount.app.createYoomountApp();
const queueTransport = new URLSearchParams(location.search).get("queue") === "worker"
    ? {type: "worker", url: "/dist/queue-worker.js"}
    : {type: "local"};
document.querySelector(`nav a[href="?queue=${queueTransport.type}"]`).setAttribute("aria-current", "page");
const {bus, frame} = await app.start(app.createStaticProvider({layout: {children: [tabs]}}, {queueTransport}));
const [notebook] = frame.getChildComponents();

const record = document.querySelector("#record");
const play = document.querySelector("#play");
const status = document.querySelector("#status");
const steps = document.querySelector("#steps");
const root = document.querySelector('[data-ym-role="frame-root"]');
const labels = new Map(pages.map(([id, title]) => [id, title]));
const logKey = "tab-tour";
const limit = 12;
const options = {allow: [select], delayMs: 600};
let startTab;
let records = [];
let recording = false;
let finishPlayback;
let position = 0;

// Наблюдаем за доставкой. Команду и вызванный ею факт связывает идентификатор.
bus.getQueueTransport().addEventListener("message", ({data}) => {
    if (data.name === select) {
        document.querySelector("#command").textContent = "Открыть «" + labels.get(data.meta.contextId) + "»";
    }
    if (data.name === changed) {
        document.querySelector("#fact").textContent = "Открыта вкладка «" + labels.get(data.meta.contextId) + "»";
        const next = records[position];
        if (finishPlayback && next && next.causality.messageId === data.meta.causationId) {
            steps.querySelector("[aria-current]")?.removeAttribute("aria-current");
            steps.children[position].setAttribute("aria-current", "step");
            position++;
            status.textContent = `Шаг ${position} из ${records.length}`;
            if (position === records.length) finishPlayback(true);
        }
    }
});

function recordSwitch(entry) {
    // Повторный клик по открытой вкладке не вызывает события смены документа.
    // Сравниваем команды по порядку, даже если Worker ещё не доставил предыдущую.
    const log = bus.ensureRecordReplayLog(logKey);
    const previous = log.at(-1)?.raw.body.meta.contextId ?? startTab;
    if (entry.raw.body.meta.contextId === previous) return;
    log.push(entry);
    showSteps();
}

function showSteps() {
    const log = bus.getRecordReplayLog(logKey) ?? [];
    steps.replaceChildren(...log.map(({raw}, index) => {
        const item = document.createElement("li");
        item.textContent = (index + 1) + ". " + labels.get(raw.body.meta.contextId);
        return item;
    }));
    status.textContent = `Записано шагов — ${log.length} из ${limit}`;
    if (log.length === limit) stopRecording();
}

function stopRecording() {
    bus.setRecorderConfig(null);
    recording = false;
    records = (bus.getRecordReplayLog(logKey) ?? []).slice();
    record.setAttribute("aria-pressed", "false");
    record.textContent = "Начать запись";
    play.disabled = records.length === 0;
    status.textContent = records.length ? "Запись готова. Можно изменить выбор и повторить." : "Вкладки не менялись.";
}

record.disabled = false;
status.textContent = "Начните запись и выберите другую вкладку.";
record.onclick = () => {
    if (recording) return stopRecording();
    startTab = notebook.getActiveContextId();
    bus.ensureRecordReplayLog(logKey).length = 0;
    bus.setRecorderConfig({
        enabled: true, mode: "macro-record", logKey,
        phases: ["send"], allow: [select], store: false, onRecord: recordSwitch
    });
    recording = true;
    play.disabled = true;
    record.setAttribute("aria-pressed", "true");
    record.textContent = "Остановить";
    showSteps();
};

play.onclick = async () => {
    const check = Yoomount.bus.createBusReplayPreflight(bus, records, options);
    if (!check.ok || check.skipped.length) {
        status.textContent = "Не все команды можно повторить. Подробности в консоли.";
        console.warn(check);
        return;
    }
    position = 0;
    steps.querySelector("[aria-current]")?.removeAttribute("aria-current");
    record.disabled = play.disabled = root.inert = true;
    const confirmed = new Promise(resolve => { finishPlayback = resolve; });
    let timeout;
    try {
        notebook.selectContext(startTab);
        const result = await Yoomount.bus.replayBusRecords(bus, records, options);
        // Пауза делает шаги видимыми. Об успешном выборе судим по фактам от вкладок.
        timeout = setTimeout(finishPlayback, 3000, false);
        status.textContent = result.ok && await confirmed
            ? "Повторено шагов — " + position
            : "Получены не все подтверждения. Проверьте очередь.";
    } catch (error) {
        status.textContent = "Повтор прерван. " + error.message;
    } finally {
        clearTimeout(timeout);
        finishPlayback = null;
        record.disabled = play.disabled = root.inert = false;
    }
};
