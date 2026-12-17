import manifest, {stations} from "./panel.manifest.js";
import {createStation, createObserver} from "./participants.js";

const target = {pluginId: "WeatherPanel", instanceId: "panel"};
const {bus} = await Yoomount.app.startYoomountApp({
    plugins: {
        catalog: [{
            manifest, self: {src: new URL("./panel.js", import.meta.url).href, type: "text/javascript"}
        }],
        assembly: [{target, activation: {eager: true}}]
    },
    layout: {
        children: [{
            component: "ExternalPluginHost", role: "center",
            runtime: {pluginId: "PanelHost", instanceId: "host"},
            state: {target, runtimeProfile: "dom-bound", visible: true}
        }]
    }
});

// Журнал нужен только для строки, связывающей факт с вызвавшей его командой.
bus.setRecorderConfig({
    enabled: true, mode: "trace-all-bus", logKey: "weather",
    recordableFamilies: ["command"], phases: ["send"], max: 20
});

// Условные показания повторяются по кругу.
const samples = {port: [8, 10, 9], peak: [-3, -5, -2], bay: [21, 19, 23]};
for (const station of stations) {
    bus.registerPlugin(createStation(station, samples[station.id]));
}

const filters = {
    local: {room: "weather.north.port", scope: "exact"},
    north: {room: "weather.north", scope: "branch"},
    network: {scope: "global"}
};
for (const [id, filter] of Object.entries(filters)) {
    const card = document.getElementById(id);
    card.querySelector("code").textContent = filter.scope;
    card.querySelector(".room").textContent = filter.room ?? "Все комнаты";
    bus.registerPlugin(createObserver(id, filter, message => display(card, message)));
}

let lastId;
function display(card, {name, room, meta}) {
    // Подсвечиваем только те панели, чей обработчик действительно сработал.
    if (lastId !== meta.messageId) {
        lastId = meta.messageId;
        for (const other of document.querySelectorAll(".received")) other.classList.remove("received");
        const commands = bus.getRecordReplayLog("weather") ?? [];
        const cause = commands.find(entry => entry.causality?.messageId === meta.causationId);
        const path = [meta.source?.instanceId ?? "Страница", name];
        if (cause) path.unshift(cause.causality.source?.instanceId ?? "Страница", cause.normalizedName);
        document.querySelector("#path").textContent = path.join(" → ");
        document.querySelector("#room").textContent = room ?? "Без комнаты";
    }
    card.classList.add("received");
    const count = card.querySelector("output");
    count.textContent = Number(count.textContent) + 1;
    const place = stations.find(station => station.room === room)?.label ?? room ?? "Без комнаты";
    const reading = name === "SIGNAL_SENT" ? "сигнал" : meta.degrees + " °C";
    card.querySelector("strong").textContent = place + " · " + reading;
}
