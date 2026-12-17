import {PausableQueue} from "./pause.js";

const target = {pluginId: "RoutePlanner", instanceId: "trail"};
const points = [
    {id: "camp", label: "Лагерь", x: 75, y: 240},
    {id: "spring", label: "Родник", x: 171, y: 112},
    {id: "pass", label: "Перевал", x: 315, y: 172},
    {id: "peak", label: "Пик", x: 459, y: 64},
    {id: "forest", label: "Лес", x: 521, y: 213},
    {id: "lake", label: "Озеро", x: 330, y: 292}
];

const select = selector => document.querySelector(selector);
const series = select("#series");
const pause = select("#pause");
const skip = select("#skip");
const state = select("#state");
const hint = select("#hint");
const steps = select("#steps");

// В приложении без демонстрационной паузы достаточно createYoomountApp().
const bootstrap = new Yoomount.bootstrap.PlatformBootstrap({
    queueTransportFactory: ({url}) => new PausableQueue(url, target, pause, skip)
});
const app = Yoomount.app.createYoomountApp({bootstrap});
const settings = {
    plugins: {
        catalog: [{
            manifestRef: new URL("./route.manifest.js", import.meta.url).href,
            self: {src: new URL("./route.js", import.meta.url).href, type: "text/javascript"}
        }],
        assembly: [{target, activation: {eager: false}}]
    }
};
const queueTransport = {type: "worker", url: "/dist/queue-worker.js"};
const {bus} = await app.start(app.createStaticProvider(settings, {queueTransport}));
const runtime = bus.getDeferredPluginRuntime();

const markers = new Map();
for (const point of points) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.point = point.id;
    button.textContent = point.label;
    button.style.left = point.x / 600 * 100 + "%";
    button.style.top = point.y / 360 * 100 + "%";
    button.disabled = true;
    button.onclick = () => send(point);
    markers.set(point.id, button);
    select("#map").append(button);
}

function send({id, label, x, y}) {
    const button = markers.get(id);
    if (button.disabled) return;
    button.disabled = true;
    const row = steps.insertRow();
    row.id = id;
    row.insertCell().textContent = label;
    row.insertCell().textContent = "0";
    row.insertCell().textContent = "Отправлена";
    button.dataset.number = steps.rows.length;
    select("#sent").textContent = steps.rows.length;
    series.disabled = true;

    bus.getSender().sendMessage(Yoomount.bus.createJobMessage("ADD_WAYPOINT", {
        family: "command", room: "trail.route",
        meta: {target, point: {id, x, y}}
    }));
}

series.onclick = () => points.slice(0, 4).forEach(send);

function showState(record) {
    if (record?.instanceId !== target.instanceId) return;
    const phase = record.definitionState;
    state.dataset.phase = phase;
    select("#buffer").textContent = record.bufferedCount;
    if (phase === "deferred" && steps.rows.length === 0) {
        state.textContent = "Суррогат";
        hint.textContent = "Пока плагин не загружен, команды по его адресу принимает временный получатель — суррогат.";
        series.disabled = false;
        for (const button of markers.values()) button.disabled = false;
    } else if (phase === "activating") {
        state.textContent = "Активация";
        hint.textContent = "Суррогат принимает команды. " + (record.bufferedCount < points.length
            ? "Добавьте ещё одну точку, пока плагин загружается." : "Все точки ждут загрузки плагина.");
    } else if (phase === "active") {
        pause.disabled = true;
        state.textContent = "Загружен";
        hint.textContent = "Теперь точки получает сам плагин. Добавьте ещё одну и сравните число проходов.";
    } else if (phase === "failed") {
        state.textContent = "Ошибка";
        hint.textContent = "Не удалось загрузить route.js. Проверьте адрес скрипта и начните заново.";
    }
    for (const {meta} of runtime.getBufferedMessages(target)) {
        select("#" + meta.point.id).cells[2].textContent = "В буфере";
    }
}

runtime.subscribe(showState);
showState(runtime.getByInstanceId(target.instanceId));

// Считаем только фактические возвраты команды из Worker. Маршрут рисуем по ответу плагина.
bus.getQueueTransport().addEventListener("message", ({data}) => {
    if (data.name === "ADD_WAYPOINT") {
        const row = select("#" + data.meta.point.id);
        row.cells[1].textContent = Number(row.cells[1].textContent) + 1;
    }
    if (data.name === "WAYPOINT_ADDED") {
        const {points, meters} = data.meta;
        const id = points.at(-1).id;
        const row = select("#" + id);
        row.cells[2].textContent = "На карте";
        markers.get(id).classList.add("visited");
        select("#done").textContent = points.length;
        select("#line").setAttribute("points", points.map(p => p.x + "," + p.y).join(" "));
        select("#length").textContent = (meters / 1000).toFixed(2).replace(".", ",") + " км";
        select("#itinerary").textContent = points.map(p => markers.get(p.id).textContent).join(" → ");
        if (points.length === markers.size) hint.textContent = "Все точки на карте. Начните заново, чтобы изменить порядок.";
    }
});
