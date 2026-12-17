import {theme, readerFrame} from "./theme.js";

const layout = {
    children: [
        {component: "ProgressBar", role: "center", state: {value: 42}},
        {component: "TopBar", role: "right", children: [
            {component: "Slider", role: "controls", state: {label: "Прочитано, %", value: 42}},
            {component: "Slider", role: "controls", state: {label: "Оттенок, °", max: 360, value: 191}}
        ]}
    ]
};

const {frame} = await Yoomount.app.startYoomountApp({name: "Reader", theme, layout});
const [progress] = frame.getChildrenInRole("center");
const [toolbar] = frame.getChildrenInRole("right");
const [read, hue] = toolbar.getChildrenInRole("controls");

function updateBook() {
    progress.setValue(read.getValue());
    document.body.style.setProperty("--hue", hue.getValue());
}
read.getModel().addStateChangedListener({stateChanged: updateBook});
hue.getModel().addStateChangedListener({stateChanged: updateBook});
updateBook();

// Выводим реального родителя каждого DOM-узла, чтобы видеть результат перестройки.
function showRoutes() {
    const list = document.querySelector("#routes");
    list.replaceChildren();
    for (const child of [progress, toolbar, read, hue]) {
        const target = child.getHtml().get().parentElement.dataset.ymRole;
        const parent = child.getParent() === frame ? "Frame" : child.getParent().getName();
        const row = document.createElement("li");
        const path = document.createElement("code");
        path.textContent = parent + "." + child.getRole() + " → " + target;
        const title = child.getName() === "Slider" ? "Slider · " + child.getLabel() : child.getName();
        row.append(title, path);
        list.append(row);
    }
}
showRoutes();

// Первые два переключателя меняют только CSS. Третий меняет место вставки.
document.querySelector("#light").onchange = event => {
    document.body.classList.toggle("light", event.target.checked);
};
document.querySelector("#below").onchange = event => {
    document.body.classList.toggle("below", event.target.checked);
};
document.querySelector("#alternate").onchange = event => {
    frame.setRoleTemplate(event.target.checked ? readerFrame("tools-progress") : null);
    showRoutes();
};
