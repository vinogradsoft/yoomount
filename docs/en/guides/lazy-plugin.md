# Load a plugin on its first command

Some visitors just look at a map. Others click a sequence of points to plan a hike. You can defer the route calculation script until the first click. What happens to the next few clicks while the script downloads?

A Yoomount plugin can have an address before its code arrives. A **surrogate** (`DeferredPluginEndpoint`) stands in at that address. It learns which messages to accept from the manifest. `DeferredPluginRuntime` keeps the commands for the real plugin.

## Watch a route take shape

Open the [lazy plugin demo](../../../examples/lazy-plugin/README.en.md) and click **Отправить 4 точки** (Send 4 points).

1. Camp, Spring, Pass and Peak appear in the buffer. Numbers on the map mark the order you picked them. The line waits for the plugin's reply.
2. Wait for the download or click **Пропустить паузу** (Skip pause). The buffer empties and you get a **4.96 km** route. Each leg on this fictional map is a straight line.
3. Click **Лес** (Forest). The route grows to **6.57 km**. The Worker column shows two trips for the first four points and one for the last.

![RoutePlanner added each point once, even though the first four commands crossed the Worker twice](../../assets/lazy-plugin.png)

Click **Начать заново** (Start over). Send four points again and add **Озеро** (Lake) during the pause. It joins the same buffer in fifth place. To see normal timing, reset, clear the pause checkbox before the first click and watch Network. The browser loads `route.manifest.js` on startup and requests `route.js` after the click.

The [teaching pause](../../../examples/lazy-plugin/pause.js) holds the internal `REGISTER_PLUGIN` message for five seconds **before requesting the script**. Coordinates go to a real Worker immediately. The surrogate keeps accepting points during a slow script download too. Leave the pause out of your own app.

## Why the Worker sees some commands twice

`queue-worker.js` handles delivery. When a command comes back to the page, the bus looks up the recipient. **The waiting plugin's buffer lives on the page.** It also works with a [local queue](queue.md).

```text
First click  → Worker → surrogate → [Camp] → activation request
Second click → Worker → surrogate → [Camp, Spring]
Registration completes
               buffer → Worker → RoutePlanner → two results
Next click   → Worker → RoutePlanner → one more result
```

The first command starts activation. More commands join the same instance's buffer without starting extra downloads.

The loader creates the instance and replaces the surrogate at the same address. On `REGISTER_COMPLETE`, `DeferredPluginRuntime` removes expired entries, clears the buffer and sends the remaining messages again in order. Each keeps its `meta.target` and `meta.messageId`. On the second pass `RoutePlanner` handles the command.

The table counts `ADD_WAYPOINT` returns from the Worker. The **Выполнено** (Completed) counter uses `WAYPOINT_ADDED` replies. An empty buffer means the commands have been forwarded. Wait for a reply to draw the route. [Macro recording](replay.md) is off throughout this demo.

## 1. Describe the recipient before loading its code

In the [manifest](../../../examples/lazy-plugin/route.manifest.js), `identity.id` names `RoutePlanner`. Two sections control how it starts.

```js
const runtime = {
    visual: false,
    singleton: true,
    lazyLoad: true,
    deferredEndpointAllowed: true,
    room: "trail.route"
};
const transport = {
    accept: {
        ADD_WAYPOINT: {
            family: "command", room: "trail.route",
            deferredPolicy: "buffer", deferredBufferLimit: 6
        }
    },
    publish: {
        WAYPOINT_ADDED: {family: "fact", room: "trail.route"}
    }
};
```

`lazyLoad` defers loading and `deferredEndpointAllowed` permits the surrogate. Declare at least one message in `transport.accept` or `transport.subscribe` so the bus knows what to deliver before the script arrives.

Here we chose a command from `accept`. An event from `subscribe` can also activate a plugin. Other subscribers may see the shared event again upon redelivery. An addressed command works well for a single recipient.

## 2. Connect the manifest, script and instance

This startup code runs in a module next to the two plugin files. It omits the teaching pause.

```js
const target = {pluginId: "RoutePlanner", instanceId: "trail"};
const settings = {
    plugins: {
        catalog: [{
            manifestRef: new URL("./route.manifest.js", import.meta.url).href,
            self: {src: new URL("./route.js", import.meta.url).href, type: "text/javascript"}
        }],
        assembly: [{target, activation: {eager: false}}]
    }
};
const app = Yoomount.app.createYoomountApp();
const queueTransport = {type: "worker", url: "/dist/queue-worker.js"};
const {bus} = await app.start(app.createStaticProvider(settings, {queueTransport}));
```

`manifestRef` points to the description and `self.src` to the executable code. `eager: true` forces loading at startup. With `eager: false` the manifest decides. This calculation has no UI and needs no [ExternalPluginHost](plugins.md).

## 3. Send each point to the same address

```js
function addPoint(id, x, y) {
    bus.getSender().sendMessage(Yoomount.bus.createJobMessage("ADD_WAYPOINT", {
        family: "command", room: "trail.route",
        meta: {target, point: {id, x, y}}
    }));
}

addPoint("camp", 75, 240);
addPoint("spring", 171, 112);
```

The sender can issue both commands immediately. The runtime manages the pending calls.

The [plugin script](../../../examples/lazy-plugin/route.js) defines `window.RoutePlanner.createPlugin`. The factory returns an object whose `getTransportHandlers().accept.ADD_WAYPOINT` takes one point. The handler adds the length of the new leg and publishes `WAYPOINT_ADDED` with the visited points and distance in metres. The map draws the line from that reply. The first two points give 1,600 m.

## 4. Inspect the pending commands

The [page](../../../examples/lazy-plugin/main.js) reads the actual buffer count. For a closer look, install this observer before sending the first point.

```js
const deferred = bus.getDeferredPluginRuntime();
function inspect(record) {
    if (record?.instanceId !== target.instanceId) return;
    console.log(record.definitionState, record.bufferedCount);
    console.table(deferred.getBufferedMessages(target).map(({meta}) => ({
        point: meta.point.id,
        messageId: meta.messageId
    })));
}
deferred.subscribe(inspect);
inspect(deferred.getByInstanceId(target.instanceId));
```

The immediate `inspect` call reports the current state if the manifest is already registered. Call `deferred.unsubscribe(inspect)` when closing the panel.

| `definitionState` | What to check |
| --- | --- |
| `deferred` | The address is ready. If it stays `declared`, check the manifest flags and incoming messages |
| `activating` | `activationTrigger` identifies what started loading, here `ADD_WAYPOINT` |
| `active` | The plugin has replaced the surrogate. A separate message will report the result |
| `failed` | Inspect `lastActivationError`, the script URL and the factory name against `identity.id`. Buffered commands remain in memory subject to expiry |

## Bound the buffer

This map allows six points, each selected once. Six slots suffice. A pointer moving across an editor can send hundreds of messages. Pick a policy per message name in the manifest.

| Option | Before the plugin loads |
| --- | --- |
| `deferredPolicy: "buffer"` | Store the message and request activation. This is the default |
| `deferredPolicy: "drop"` | Skip the message without requesting activation |
| `deferredPolicy: "reject"` | Report an error and request activation |
| `deferredTtlMs` | Discard expired entries when the buffer is checked. By default entries never expire |
| `deferredBufferLimit` | Maximum entries of this name per instance. Unlimited by default. Zero allows activation without storage |
| `deferredOverflowPolicy` | Drop the oldest entry (`drop-oldest`, default), drop the new one (`drop-newest`) or report an error (`reject`) |

For a cursor, `deferredBufferLimit: 1` and `drop-oldest` often suffice. On the map that would leave just the last point. Inspect dropped and expired counts with `deferred.getBufferedSummary(target)`. Reloading clears the buffer.

[Complete example](../../../examples/lazy-plugin/README.en.md) · [Commands and facts](messages.md) · [Worker queue](queue.md) · [Browser API](../reference/api.md)
