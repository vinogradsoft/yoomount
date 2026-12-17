# Rooms, plugins and the message bus

A weather station sends a reading to the port dispatcher, the northern desk and a network log. Tomorrow a station opens at a northern lighthouse. Which listeners need new code?

Give the lighthouse the room `weather.north.lighthouse`. The northern desk and network log can pick up its readings through existing subscriptions. The port dispatcher keeps seeing just the port.

| Question | What to choose | Example |
| --- | --- | --- |
| Who should do the work? | Command, exact room and `meta.target` | Take a reading at the pass |
| Who needs the result? | Message name, family and subscription `scope` | The northern desk and network log |
| When should a participant be active? | Plugin type, registration and lifecycle | A panel has a home in the window. A station can run without a UI |

## Predict the recipients

Open [Rooms and subscriptions](../../../examples/rooms/README.en.md). In **Снять показание** (Take a reading) mode, click **Порт** (Port) and **Перевал** (Pass). The temperatures are simulated.

![The port still shows 8 °C while the other two panels show the latest reading from the pass](../../assets/rooms.png)

Click **Бухта** (Bay). The counters should now read **1, 2 and 3**. Each panel counts only messages delivered to its own handler.

| Reading taken in | Port · `exact` | North · `branch` | Network · `global` |
| --- | --- | --- | --- |
| `weather.north.port` | Yes | Yes | Yes |
| `weather.north.peak` | — | Yes | Yes |
| `weather.south.bay` | — | — | Yes |

Choose **Подать сигнал** (Send a signal) and click the pass. The same two panels light up. Look at the sender between the stations and the recipients. This time `panel` sent the signal itself. Station `peak` took no measurement.

## Decide who owns the action

A bus connects participants in one app. A sender queues a message. When it returns from the queue, the router finds its owner or matching subscribers and calls their handlers.

```text
Take a reading

Panel ── TAKE_READING ──→ Station peak
            command            │
                      TEMPERATURE_RECORDED
                              fact
                               ├──→ Northern desk
                               └──→ Network log

Send a signal

Panel ── SIGNAL_SENT ──┬──→ Northern desk
            event      └──→ Network log
```

Only the station knows the reading, so it reports the result itself. For a signal, the button press is already enough information for the listeners.

| `family` | Use it to | Delivery |
| --- | --- | --- |
| `command` | Ask for an action such as taking a reading | One owner through `accept` |
| `request` | Ask for information such as the last saved reading | One owner through `accept`. The app arranges the response |
| `fact` | Announce a completed change such as a new reading | All matching listeners through `subscribe` |
| `event` | Report an occurrence such as an operator signal | All matching listeners through `subscribe` |

The two pairs share routing rules. The family also communicates intent. `await sender.sendMessage(...)` cannot return a measurement. Agree on a response message and connect it to the request with [chain identifiers](messages.md).

## Choose room boundaries

A room is a dot-separated path. Organize paths by the data you want to listen to together. There is no separate create or join step.

```text
weather
├── north
│   ├── port
│   └── peak
└── south
    └── bay
```

The [demo](../../../examples/rooms/main.js) needs just three filters.

```js
const filters = {
    local:   {room: "weather.north.port", scope: "exact"},
    north:   {room: "weather.north", scope: "branch"},
    network: {scope: "global"}
};
```

- **`exact`** is the default. A listener in `weather.north` skips a message from `weather.north.peak`. With no explicit or inherited room it hears only messages without a room.
- **`branch`** includes the named room and its descendants. `weather.north.port.dock` matches the northern desk. `weather.northeast` belongs to a different branch.
- **`global`** includes every room and messages without a room. The name and family still have to match. Listening for `TEMPERATURE_RECORDED` leaves unrelated messages alone.

Use a plain path in `room`. Patterns like `weather.north.*` belong to [record and replay filters](replay.md). Use `scope: "branch"` for a subscription.

### Address a command

The bus matches the **name, family and exact room**, then checks `meta.target`. A handler in `weather.north` cannot take a command sent to `weather.north.peak`. Branch matching applies to subscriptions.

All three stations share `pluginId: "Station"`. Each has a distinct `instanceId` such as `port`, `peak` or `bay`. Specify the instance when two instruments in one room handle the same command. A single matching owner can receive a command without a target. If you include a target, it must match even with just one owner.

Send two addressed commands for two measurements. To announce a shift change, publish an event. Adding `meta.target` to an event does not narrow its audience.

## Choose a plugin type

Different plugin types can share rooms. The important difference is how they join and leave the app.

| `getType()` | Good fit | In the demo |
| --- | --- | --- |
| `visible` | Editor or panel with its own UI | [WeatherPanel](../../../examples/rooms/panel.js) extends `DomBoundExternalPlugin`. An [ExternalPluginHost](plugins.md) provides space on the page |
| `hidden` | Calculation, storage or handler without a panel | [Station](../../../examples/rooms/participants.js) stores readings and accepts commands |
| `system` | A service the app keeps connected, such as a shared log | [Observer](../../../examples/rooms/participants.js) starts listening when `bus.registerPlugin(observer)` runs |

The external plugin and its host have separate addresses. In [main.js](../../../examples/rooms/main.js), `panel` belongs to `WeatherPanel` and `host` to `PanelHost`. The former provides the UI and the latter places it. The manifest declares `runtime.visual: true` and the `dom-bound` profile connects the plugin to a DOM location.

**Registration and subscription are separate steps.** A direct `bus.registerPlugin` installs `accept` handlers and supplies a sender via `setSender` when available. For `system` plugins it also connects declared subscriptions. `bus.unregisterPlugin(observer)` removes those automatic subscriptions.

For a `hidden` plugin, `plugins.assembly` connects subscriptions after the load session. [Lazy activation](lazy-plugin.md) connects them after registration. With manual registration you manage subscriptions yourself. The stations here only need `accept`.

A visible plugin's container can affect when it accepts commands and listens. If the log must keep collecting messages with the panel closed, keep it in a separate long-lived participant. The panel can request the current state when it opens.

## Describe a participant

An external plugin declares `transport` in its [manifest](../../../examples/rooms/panel.manifest.js). A component uses `runtime.transport`. A manually registered object can return the same description from `getTransportMessageDescriptors()`.

| Section | Meaning | Implementation |
| --- | --- | --- |
| `accept` | Commands and requests to handle | `getTransportHandlers().accept` |
| `publish` | Outgoing messages and their defaults | Plugin methods that call the sender |
| `subscribe` | Facts and events to observe | `getTransportHandlers().subscribe` |

Match handler names to the declarations. This small station always returns the same reading.

```js
const room = "weather.north.peak";
const station = {
    getName: () => "Station",
    getInstanceId: () => "peak",
    getType: () => "hidden",
    setSender(sender) { this.sender = sender; },
    getTransportMessageDescriptors() {
        return {
            accept: {TAKE_READING: {family: "command", room}},
            publish: {TEMPERATURE_RECORDED: {family: "fact", room}}
        };
    },
    getTransportHandlers() {
        return {accept: {
            TAKE_READING() {
                this.sender.sendMessage(Yoomount.bus.createJobMessage("TEMPERATURE_RECORDED", {
                    meta: {degrees: -3}
                }));
            }
        }};
    }
};
```

Register it with `bus.registerPlugin(station)`. The handler is a regular method so `this` refers to the station. The [complete version](../../../examples/rooms/participants.js) changes values on every measurement.

The sender from `setSender` fills in missing `family` and `room` values from `publish` and adds `meta.source`. The recipient sees `meta.source.instanceId === "peak"`. For the page-level `bus.getSender()`, supply the family and room explicitly.

The [panel](../../../examples/rooms/panel.js) calls `this.sendCommandTo(target, "TAKE_READING", {}, {room})` for a reading and `this.send("SIGNAL_SENT", {}, {room})` for a signal. Both families come from `publish`. The selected station determines the room.

`runtime.room` gives a component a default room. Override it per message. A panel can operate in a document's room while also listening for application-wide status changes with `scope: "global"`.

## Try a separate bus in the console

Open the [standalone demo](../../../examples/rooms/README.en.md) in its own tab and use its browser console. The snippets use [participants.js](../../../examples/rooms/participants.js) and a separate bus so the page counters stay unchanged.

```js
const {createStation, createObserver} = await import("./participants.js");
const bus = new Yoomount.bus.Bus();
const port = createStation({id: "port", room: "weather.north.port"}, [8, 10]);
const north = createObserver("north", {room: "weather.north", scope: "branch"}, message => {
    console.log(message.meta.source.instanceId, message.room, message.meta.degrees);
});
bus.registerPlugin(port);
bus.registerPlugin(north);
```

Check the route and ask the port for one measurement.

```js
const command = Yoomount.bus.createJobMessage("TAKE_READING", {
    family: "command",
    room: "weather.north.port",
    meta: {target: {pluginId: "Station", instanceId: "port"}}
});
console.log(bus.getMessageDiagnostics(command.body).routeSummary);
bus.getSender().sendMessage(command);
```

The summary should show `owner.instanceId` as `port`. A moment later the listener prints `port weather.north.port 8`. Repeat the last line for `10`. The station chooses the value. The desk just observes it.

Check the audience for the next fact, disconnect the desk and check again.

```js
const fact = {name: "TEMPERATURE_RECORDED", family: "fact", room: "weather.north.port"};
console.log(bus.getMessageDiagnostics(fact).routeSummary.subscriberCount);
bus.unregisterPlugin(north);
console.log(bus.getMessageDiagnostics(fact).routeSummary.subscriberCount);
```

Expect `1` and then `0`. The station can still take a reading. Nobody is watching.

### Remember readings while a panel is closed

Add a hidden plugin that keeps the latest value for each room.

```js
const latest = new Map();
const cache = {
    getName: () => "ReadingCache",
    getInstanceId: () => "latest",
    getType: () => "hidden",
    getTransportMessageDescriptors() {
        return {subscribe: {TEMPERATURE_RECORDED: {family: "fact", scope: "global"}}};
    },
    getTransportHandlers() {
        return {subscribe: {
            TEMPERATURE_RECORDED({room, meta}) {
                latest.set(room, meta.degrees);
            }
        }};
    }
};
bus.registerPlugin(cache);
const runtime = bus.getPluginRuntimeCoordinator();
runtime.subscribeDeclaredMessages(cache);
```

`latest.size` starts at zero. Subscriptions only hear future messages. Run `bus.getSender().sendMessage(command)` again. After delivery, read `latest.get("weather.north.port")`. More readings in that room replace the value without increasing the size. Signals never enter the map because it listens only for `TEMPERATURE_RECORDED`.

Disconnect the subscription you created and clean up the experiment.

```js
runtime.unsubscribeDeclaredMessages(cache);
bus.unregisterPlugin(cache);
bus.unregisterPlugin(port);
bus.getQueueTransport().dispose();
```

This disposes the queue of your isolated bus. In an application use the bus returned by `app.start(...)` and keep its queue running while other participants need it. Identically named rooms on separate buses cannot exchange messages.

## Apply the pattern to an editor

| Task | Possible design |
| --- | --- |
| Change a shape in the first document | Address a `SET_WIDTH` command to its canvas in `editor.documents.first` |
| Refresh the inspector after a change | Let the canvas publish a `WIDTH_CHANGED` fact to that exact room |
| Record edits to both documents | Listen for `WIDTH_CHANGED` on the `editor.documents` branch |
| Collect changes across the app | Subscribe to selected names with `scope: "global"` |

These names illustrate the pattern. See the [poster editor](poster.md) for real canvas commands. When both views always display the same data, consider a [shared model](shared-model.md).

If a change gets lost, inspect `bus.getMessageDiagnostics(message.body).routeSummary`. Check `routeFound`, `owner` and `ownerRouting.error` for commands or `subscriberCount` and `deliveryScopes` for events. This describes the current route. To verify execution, look for the response fact, the [trace](messages.md) and `bus.getDispatchErrorLog()`.

[Demo files](../../../examples/rooms/README.en.md) · [Queue](queue.md) · [External plugins](plugins.md) · [Lazy loading](lazy-plugin.md)
