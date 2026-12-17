# Browser API

In these examples, `Yoomount` is either `window.Yoomount` after loading the classic script or the result of `import * as Yoomount from "yoomount"` in a bundled project. See [getting started](../getting-started.md) and [API stability](stability.md).

## Start an application

```js
const app = Yoomount.app.createYoomountApp();
const {frame, bus, config} = await app.start({
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
});
```

| Method | When to use it |
| --- | --- |
| `Yoomount.app.mount(target, source, options)` | [Embed an editor](../guides/embedding.md) in a DOM element given an element reference or CSS selector |
| `Yoomount.app.startYoomountApp(source, options)` | Create and start an app with a settings object or provider |
| `Yoomount.app.createYoomountApp(options)` | Prepare how the app loads configuration before starting |
| `app.createStaticProvider(config, options)` | Supply configuration from memory |
| `app.createUrlProvider({url, queueTransport})` | Load JSON from a server |
| `app.start(source)`, `app.mount(target, source)` | Get a promise for `{frame, bus, config, theme, onDestroy, destroy}` |
| `app.startDefault()` | Open an empty frame with a local queue |
| `Yoomount.app.startYoomountWithArgs(args)` | Pass a `Map` with `env` for a configuration URL and optional `queueTransport` for a Worker |

Supply your own `bootstrap` in `options` if you have [registered a component](../guides/components.md).

## Work with the running editor

- `editor.destroy()` closes the editor and releases resources. Returns `true` the first time and `false` on subsequent calls.
- `editor.onDestroy(callback)` registers a cleanup function and returns a function to unregister it.
- `editor.theme` gives you this editor's theme manager.
- `frame.getChildComponents()` returns direct children of the frame. Use each child's methods, for example the [tab group API](../components/tabs.md).
- `frame.toConfig()` collects a [configuration snapshot](../guides/state.md).
- `config.getJsonObject()` returns the initial settings. Use the frame snapshot to see changes.
- `config.getLayoutDiagnostics()` reports structural errors and [UI command warnings](config.md).
- `bus.getSender().sendMessage(message)` queues a [message](../guides/messages.md).
- `bus.getPluginInstanceResolver().resolve(target)` looks up a participant by address. For a component registered through an adapter, call `getComponent()` on the adapter. An external plugin exposes its own API.
- `bus.getDeferredPluginRuntime()` exposes [lazy plugin state](../guides/lazy-plugin.md). Call `getByInstanceId(instanceId)` for activation state, `getBufferedMessages(target)` for pending messages and `getBufferedSummary(target)` for counters.

## Inspect the queue, record and replay

`bus` is the instance returned at startup. `Yoomount.bus` provides functions that operate on a bus or a log.

| Call | Result |
| --- | --- |
| `Yoomount.bus.createJobMessage(name, {family, room, meta})` | Builds a `head: "job"` envelope with a `body`. Send it separately |
| `bus.registerPlugin(plugin)`, `bus.unregisterPlugin(plugin)` | Connect or disconnect an instance. See [plugin types and subscriptions](../guides/rooms.md) |
| `bus.observeMessages(listener)` | Receives copies as `{phase, ts, payload}` for `send` and `dispatch` independently of macro recording. Returns an unsubscribe function. See [DevTools](../guides/devtools.md) |
| `bus.getMessageDiagnostics(message.body).routeSummary` | Checks a route without sending. Inspect `owner` for a command, `subscriberCount` and `deliveryScopes` for a fact or event |
| `config.getQueueTransportConfig()` | Current [queue settings](../guides/queue.md) |
| `bus.getDispatchErrorLog()` | Recent errors during delivery |
| `bus.setRecorderConfig(options)` | Replaces recorder settings. Pass `null` to stop recording and leave the log in memory |
| `bus.getRecordReplayLog(key)` | Entries or `null`. Omit the argument when `logKey` is unset |
| `bus.ensureRecordReplayLog(key)` | Returns the log array, creating it on first use |
| `Yoomount.bus.getBusTraceChain(records, correlationId)` | Related messages or `null` |
| `Yoomount.bus.createBusReplayPreflight(bus, records, options)` | Checks the sequence without sending. Inspect `ok`, `replayableCount`, `skipped`, `missingHandlers` and `validationErrors` |
| `await Yoomount.bus.replayBusRecords(bus, records, options)` | Returns `ok`, `preflight`, `replayedCount` and `replayedNames`. A failed check sends zero commands |

To update a list of steps live, pass an `onRecord` function with the other recorder options. The [tab demo](../../../examples/replay/main.js) sets `store: false` and uses `onRecord` to append only changes of tab.

Omit `options` to use [startup settings](config.md), or pass the same options to preflight and replay. See [a single click trace](../guides/messages.md) and [recording a sequence](../guides/replay.md).

## Share a model between components

Extend `Yoomount.components.AbstractModel` for your own data. Views based on `Yoomount.components.ComponentUI` access it through a component. The [temperature example](../guides/shared-model.md) uses different UIs and a single model.

| `AbstractModel` method | Behavior |
| --- | --- |
| `model.addStateChangedListener(listener)` | Subscribes an object with `stateChanged(event)`. Registering the same object twice keeps one subscription |
| `model.fireStateChanged()` | Calls listeners synchronously. Invoke after changing the data. `event.getSource()` returns the model |
| `model.removeStateChangedListener(listener)` | Removes the same object you registered |
| `model.getStateChangedListenerCount()` | Current subscriber count |

In a custom view, `getBuiltinRoleTemplate()` supplies the initial markup and `transform(component)` updates it from the model. Pair `installDomListeners(component)` with `uninstallDomListeners(component)`. Tie subscriptions to document membership with `addDocumentChangedListener({insert, remove})`.

## Drag and drop

Use `setDraggableProgram` to install a subclass of `Yoomount.components.DraggableProgram` on the item. Register a subclass of `Yoomount.components.DropZoneProgram` on the container through `setDropZoneProgram`. Check the template against the programs with `Yoomount.components.createDndTemplateDiagnostics(component)`.

[Slide strip](../guides/custom-dnd.md) · [Methods, arguments and states](dnd.md)

## Themes and placement

| Call | Result |
| --- | --- |
| `Yoomount.theme.createDataRoleTemplate(options)` | Template built from `data-ym-role` markers |
| `Yoomount.theme.createRoleTemplate(options)` | Template with complete CSS selectors |
| `Yoomount.theme.diagnoseRuntimeThemeConfig(settings)` | Check of the `theme` section, including markup in a browser |
| `Yoomount.theme.ThemeManager.getInstance()` | Shared theme manager |
| `container.getChildrenInRole(role)` | Children in the given role |
| `container.getRoleTarget(role)` | DOM element for that role on this instance |
| `component.setRoleTemplate(template)` | Replaces the instance template. Pass `null` to return to the theme |

[Create a theme](../guides/themes.md) · [Place children](../guides/theme-layout.md) · [Studio roles](templates.md)

## Namespaces

| Namespace | Main entry points |
| --- | --- |
| `app` | Creating and starting an application |
| `bootstrap` | `PlatformBootstrap`, `ComponentFactory`, `RuntimeConfig`, `StaticConfigProvider`, `JsonUrlConfigProvider` |
| `components` | `Frame`, `TabbedPane`, `SplitPane`, `HtmlSurface`, `Slider` and other [controls](../components/README.md) |
| `bus` | `createJobMessage`, `DomBoundExternalPlugin`, `createBusReplayPreflight`, `replayBusRecords` |
| `theme` | `createDataRoleTemplate`, `createRoleTemplate`, `diagnoseRuntimeThemeConfig`, `getRuntimeThemePackNames` |
| `planning` | `PlanRequestBuilder`, `PlanValidator` and `PlanExecutor` to describe, check and run sequences of actions |

Inspect `Object.keys(Yoomount.components)` in your browser or open the [public entry points](../../../src/public/).

## Distribution files

| File | Purpose |
| --- | --- |
| `dist/yoomount.js` | Classic browser build exposing `window.Yoomount` |
| `dist/yoomount.mjs` | ES module for browsers and bundlers |
| `dist/yoomount.css` | Studio component styles |
| `dist/queue-worker.js` | Optional queue Worker |
| `dist/devtools/` | Optional [inspector](../guides/devtools.md). Copy the whole directory |
| `types/`, `dist/yoomount.schema.json`, `dist/plugin.schema.json` | [Types and JSON validation](../guides/types.md) |

For bundlers use `import {app} from "yoomount"` and `import "yoomount/yoomount.css"`. The Worker entry is `yoomount/queue-worker.js`. See [getting started](../getting-started.md).
