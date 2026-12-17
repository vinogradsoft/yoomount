const {Container, ComponentUI} = Yoomount.components;

export class Chart extends Container {
    #model;

    constructor(model, ui) {
        super();
        this.name = "Chart";
        this.#model = model;
        this.setUI(ui);
        this.addDocumentChangedListener({
            insert: () => model.addStateChangedListener(this),
            remove: () => model.removeStateChangedListener(this)
        });
    }

    getModel() { return this.#model; }

    stateChanged() {
        this.transform(this);
    }
}

const template = Yoomount.theme.createDataRoleTemplate({
    html: `<section class="chart" data-ym-role="chart-root">
        <h2 data-ym-role="chart-title"></h2>
        <p data-ym-role="chart-description"></p>
        <div class="plot">
            <svg viewBox="0 0 462 230" aria-hidden="true" data-ym-role="chart-svg"></svg>
            <div class="days" data-ym-role="chart-days"></div>
        </div>
        <div class="edit">
            <div>
                <strong data-ym-role="chart-day"></strong>
                <small data-ym-role="chart-limits"></small>
            </div>
            <div class="stepper">
                <button type="button" data-step="-1" aria-label="На градус ниже">−</button>
                <output data-ym-role="chart-value"></output>
                <button type="button" data-step="1" aria-label="На градус выше">+</button>
            </div>
        </div>
    </section>`,
    roles: {
        title: "chart-title", description: "chart-description", plot: "chart-svg",
        days: "chart-days", day: "chart-day", limits: "chart-limits", value: "chart-value"
    }
});

function svg(parent, tag, attributes) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent.append(node);
    return node;
}

// У обоих графиков одинаковый масштаб. Для этой недели достаточно 0…32 °C.
const y = degrees => 204 - degrees * 5.75;
const x = (index, count) => 36 + (index + 0.5) * 420 / count;

class ChartUI extends ComponentUI {
    getBuiltinRoleTemplate() { return template; }

    installDomListeners(chart) {
        const root = chart.getHtml().get();
        const model = chart.getModel();
        const onClick = event => {
            const button = event.target.closest("button");
            if (!button) return;
            if (button.hasAttribute("data-index")) model.select(Number(button.dataset.index));
            if (button.hasAttribute("data-step")) {
                model.setEvening(model.getDay().evening + Number(button.dataset.step));
            }
        };
        root.addEventListener("click", onClick);
        this.removeClick = () => root.removeEventListener("click", onClick);
    }

    uninstallDomListeners() {
        this.removeClick?.();
        this.removeClick = null;
    }

    transform(chart) {
        const root = chart.getHtml()?.get();
        if (!root?.isConnected) return;
        const model = chart.getModel();
        const day = model.getDay();
        root.setAttribute("aria-label", this.title);
        chart.getRoleTarget("title").textContent = this.title;
        chart.getRoleTarget("description").textContent = this.description;
        chart.getRoleTarget("day").textContent = day.name + " · вечер";
        chart.getRoleTarget("limits").textContent = "От " + day.low + " до " + day.high + " °C";
        chart.getRoleTarget("value").textContent = day.evening + " °C";
        root.querySelector('[data-step="-1"]').disabled = day.evening === day.low;
        root.querySelector('[data-step="1"]').disabled = day.evening === day.high;

        const plot = chart.getRoleTarget("plot");
        plot.replaceChildren();
        for (let degrees = 0; degrees <= 32; degrees += 8) {
            svg(plot, "path", {class: "grid", d: `M36 ${y(degrees)}h420`});
            svg(plot, "text", {x: 27, y: y(degrees) + 4, "text-anchor": "end"}).textContent = degrees + "°";
        }
        const at = index => x(index, model.length);
        svg(plot, "rect", {class: "cursor", x: at(model.selected) - 21, y: 6, width: 42, height: 204, rx: 9});
        this.draw(plot, model, at);

        // Сами кнопки сохраняются, чтобы при обновлении не терять фокус клавиатуры.
        const days = chart.getRoleTarget("days");
        for (let i = 0; i < model.length; i++) {
            const reading = model.getDay(i);
            let button = days.children[i];
            if (!button) {
                button = document.createElement("button");
                button.type = "button";
                button.dataset.index = i;
                button.textContent = reading.short;
                days.append(button);
            }
            button.setAttribute("aria-pressed", String(i === model.selected));
            button.setAttribute("aria-label", `${reading.name}, от ${reading.low} до ${reading.high} °C, утром ${reading.morning} °C, вечером ${reading.evening} °C`);
        }
    }
}

export class RangeUI extends ChartUI {
    title = "За сутки";
    description = "Размах от минимума до максимума. Слева утро, справа вечер.";

    draw(plot, model, at) {
        for (let i = 0; i < model.length; i++) {
            const day = model.getDay(i);
            const cx = at(i);
            svg(plot, "path", {class: "range", d: `M${cx} ${y(day.low)}V${y(day.high)}`});
            svg(plot, "path", {class: "morning", d: `M${cx} ${y(day.morning)}h-12`});
            svg(plot, "path", {class: "evening", d: `M${cx} ${y(day.evening)}h12`});
        }
    }
}

export class LineUI extends ChartUI {
    title = "По вечерам";
    description = "Каждая точка показывает вечернюю температуру за один день.";

    draw(plot, model, at) {
        const points = Array.from({length: model.length}, (_, i) => [at(i), y(model.getDay(i).evening)]);
        const line = points.map(point => point.join(",")).join(" ");
        svg(plot, "polygon", {class: "area", points: `${at(0)},204 ${line} ${at(model.length - 1)},204`});
        svg(plot, "polyline", {class: "line", points: line});
        points.forEach(([cx, cy], i) => {
            const selected = i === model.selected;
            svg(plot, "circle", {cx, cy, r: selected ? 7 : 4, class: selected ? "selected" : "point"});
        });
    }
}
