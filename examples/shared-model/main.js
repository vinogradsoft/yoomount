import {Week} from "./model.js";
import {Chart, RangeUI, LineUI} from "./charts.js";

// Условные показания за одну неделю. В приложении их можно получить с сервера.
const week = new Week([
    {name: "Понедельник", short: "Пн", low: 4, high: 18, morning: 8, evening: 14},
    {name: "Вторник", short: "Вт", low: 8, high: 24, morning: 12, evening: 20},
    {name: "Среда", short: "Ср", low: 11, high: 29, morning: 16, evening: 24},
    {name: "Четверг", short: "Чт", low: 6, high: 23, morning: 19, evening: 13},
    {name: "Пятница", short: "Пт", low: 8, high: 27, morning: 14, evening: 19},
    {name: "Суббота", short: "Сб", low: 13, high: 31, morning: 17, evening: 26},
    {name: "Воскресенье", short: "Вс", low: 12, high: 28, morning: 22, evening: 18}
]);
week.select(2);

const ranges = new Chart(week, new RangeUI());
const line = new Chart(week, new LineUI());

const dashboard = Yoomount.theme.createDataRoleTemplate({
    html: `<div class="dashboard" data-ym-role="frame-root">
        <div data-ym-role="ranges"></div>
        <div data-ym-role="line"></div>
    </div>`,
    roles: ["ranges", "line"]
});
const {frame} = await Yoomount.app.startYoomountApp({theme: {templates: {Frame: dashboard}}});
frame.addTo("ranges", ranges);
frame.addTo("line", line);

const toggle = document.querySelector("#toggle");
function showSubscriptions() {
    document.querySelector("#same").textContent = String(ranges.getModel() === line.getModel());
    document.querySelector("#count").textContent = week.getStateChangedListenerCount();
    toggle.textContent = line.isDocumentInserted() ? "Отключить линию" : "Вернуть линию";
}

toggle.onclick = () => {
    if (line.isDocumentInserted()) frame.removeComponent(line);
    else frame.addTo("line", line);
    showSubscriptions();
};
showSubscriptions();
