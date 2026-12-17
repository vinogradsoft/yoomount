# One model, two charts

On Wednesday evening the thermometer read 24 °C. One chart shows a green tick on the right of a vertical line. The other shows a point above Wednesday. If the reading should be 25 °C, how many values do you have to correct?

Open [One model, two charts](../../../examples/shared-model/README.en.md). You can edit a week of fictional weather data on the page.

![A daily range chart and an evening line chart read one model](../../assets/shared-model.png)

1. Click **+** under the left chart. The green tick and the point on the right both rise. The morning reading and the day's limits stay put.
2. Choose Friday (**Пт**) in the right chart and click **−**. Both charts now show 18 °C for Friday evening.
3. Click **Отключить линию** (Disconnect line). One subscriber remains. Change the temperature on the left and reconnect the line. It immediately draws the current value.

The page displays `ranges.getModel() === line.getModel()` throughout. A result of `true` means both references point to **one object in memory**. The subscriber count tells you how many components will hear about the next edit.

## Where the charts meet

In [main.js](../../../examples/shared-model/main.js), the app constructs a single `Week` with seven days and gives it to both components. Here is the same idea with three days.

```js
const week = new Week([
    {name: "Monday", short: "Mon", low: 4, high: 18, morning: 8, evening: 14},
    {name: "Tuesday", short: "Tue", low: 8, high: 24, morning: 12, evening: 20},
    {name: "Wednesday", short: "Wed", low: 11, high: 29, morning: 16, evening: 24}
]);
week.select(2);

const ranges = new Chart(week, new RangeUI());
const line = new Chart(week, new LineUI());
```

Import `Week` from [model.js](../../../examples/shared-model/model.js) and `Chart`, `RangeUI` and `LineUI` from [charts.js](../../../examples/shared-model/charts.js). Each chart has its own DOM elements, input handlers and UI object. Neither needs a reference to the other.

The [frame template](theme-layout.md) has space for both charts. Add the components once the frame is ready.

```js
frame.addTo("ranges", ranges);
frame.addTo("line", line);
```

## Decide what belongs to the model

[Week](../../../examples/shared-model/model.js) extends `Yoomount.components.AbstractModel`. It holds the readings and the selected day index. That shared selection highlights Friday in both charts. To let users compare different days, put the index in each component and keep only the readings in the model.

Inside `Week`, `setEvening` requires an integer within the day's limits and ignores unchanged values.

```js
setEvening(value) {
    const day = this.getDay();
    if (!Number.isInteger(value) || value < day.low || value > day.high || value === day.evening) {
        return false;
    }
    this.#days[this.#selected] = Object.freeze({...day, evening: value});
    this.fireStateChanged();
    return true;
}
```

There is one array of readings. An edit replaces one entry. `getDay()` returns a read-only record so drawing code cannot bypass validation by mutating it. Read the current record again after a notification.

## Subscribe both views

Each `Chart` instance subscribes to the model. The first constructor argument supplies the data and the second determines how to draw it.

```js
class Chart extends Yoomount.components.Container {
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
```

The chart subscribes when it enters the document. Yoomount triggers the initial render even if the model has never changed.

When you click **+**, four things happen.

1. The button reads the current temperature and calls `model.setEvening(value + 1)`.
2. The model saves a valid change and calls `fireStateChanged()` once.
3. `AbstractModel` synchronously calls `stateChanged(event)` on each listener. `event.getSource()` identifies the model.
4. Each `Chart` invokes its own `transform`. The view reads fresh data through `chart.getModel()` and redraws its own chart.

Keep `stateChanged` focused on rendering. Writing back to the model inside a listener can start another round of notifications.

## Draw the same data differently

The views extend `ComponentUI` through [ChartUI](../../../examples/shared-model/charts.js), which provides the markup, buttons, axes and selected-day highlight. Each view implements its own `draw`.

| View | Fields | Drawing |
| --- | --- | --- |
| `RangeUI` | `low`, `high`, `morning`, `evening` | A line from low to high with morning on the left and evening on the right |
| `LineUI` | Each day's `evening` | Points joined by a line |

Colors, SVG coordinates and click handlers belong in the UI. The same model works in an app without charts.

## Disconnect and reconnect

The button calls `frame.removeComponent(line)`. As it leaves the document, `Chart` removes the same listener object (`this`) it registered. The detached chart still holds its `week` reference. Calling `frame.addTo("line", line)` subscribes it again and draws current data in one pass.

Hiding an element with CSS leaves its subscription active. After several disconnects and reconnects, `week.getStateChangedListenerCount()` should still be two with both charts present.

## Add a third view

Append a text summary to [main.js](../../../examples/shared-model/main.js). It needs no axes, SVG or buttons.

```js
class SummaryUI extends Yoomount.components.ComponentUI {
    getBuiltinRoleTemplate() {
        return Yoomount.theme.createDataRoleTemplate({
            html: '<p class="summary"><output data-ym-role="reading"></output></p>',
            roles: ["reading"]
        });
    }

    transform(chart) {
        const reading = chart.getRoleTarget("reading");
        if (!reading?.isConnected) return;
        const day = chart.getModel().getDay();
        reading.textContent =
            day.name + " · morning " + day.morning + " °C, evening " + day.evening + " °C";
    }
}

const summary = new Chart(week, new SummaryUI());
frame.addTo("ranges", summary);
showSubscriptions();
```

On Wednesday, the summary below the first chart should show 16 °C in the morning and 24 °C in the evening. You now have three subscribers. Change the right chart and watch the summary update. Only the new UI was needed.

## Share references across the right boundary

Use this pattern when components can share one JavaScript reference. Save the readings and selected day in JSON. On restore, instantiate `Week` once and pass it to each view. Two calls to `new Week(days)` create two independent models even with identical input.

For a [Worker queue](queue.md), send plain data such as the day index and new value. Let the handler on the page apply it to the shared model. For [record and replay](replay.md), record the command that makes the edit once. Local `fireStateChanged()` calls stay outside the bus log.

[Custom components](components.md) · [Templates and roles](theme-layout.md) · [Workspace state](state.md)
