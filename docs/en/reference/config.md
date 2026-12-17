# Configuration fields

Use [TypeScript declarations or JSON Schema](../guides/types.md) for editor suggestions and validation.

A small working configuration can have just one component in the middle of the window.

```json
{
  "layout": {
    "children": [
      {
        "component": "ProgressBar",
        "role": "center",
        "state": {"value": 65}
      }
    ]
  }
}
```

Save this JSON as `editor.json` in your web directory and load it from the page.

```js
const app = Yoomount.app.createYoomountApp();
const source = app.createUrlProvider({url: "./editor.json"});
const {frame} = await app.start(source);
```

## Top-level fields

| Field | Purpose |
| --- | --- |
| `name`, `title`, `description` | Window metadata for your application |
| `layout.children` | Top-level components |
| `layout.roleOverrides` | CSS selectors for particular frame targets. See [moving the progress bar](../guides/theme-layout.md) |
| `layout.runtime` | Address and messages for the root frame |
| `theme.templatePack` | Template pack name. Yoomount ships with `studio` |
| `theme.templatePacks` | Additional packs applied in order after `templatePack` |
| `theme.templates` | [Custom templates](../guides/themes.md) keyed by component type |
| `styles.css` | Array of additional stylesheet link descriptors. Load the main CSS in HTML |
| `plugins.catalog` | Plugin manifest and script locations |
| `plugins.assembly` | Instances and activation rules. For [first-command loading](../guides/lazy-plugin.md), set `activation.eager: false` and configure the manifest |
| `automation.recordReplay` | [Recording and playback](../guides/replay.md) settings |

## Component nodes

Each node in `children` needs two fields. `component` is a factory name such as `SplitPane`. `role` places it inside its immediate parent. For the top level use `layout.children`. Within a component, put `children` on the node itself.

To change where a container places its children, put `roleOverrides` next to its `children`. The key is the child role and the value is a CSS selector within the parent template. For example, adding `roleOverrides: {right: '[data-ym-role="frame-bottom"]'}` to `layout` places children with role `right` at the bottom of the Studio frame. See [roles, markup and CSS](../guides/theme-layout.md).

Put component-specific fields in `state`, such as `contexts` for tabs and `panes` for a splitter. Use `runtime` for `pluginId`, `instanceId`, `room`, `transport` and `capabilities`. A `runtime` object requires a non-empty `pluginId`.

`runtime.room` supplies the default room. In `runtime.transport.subscribe` set `scope` to choose the reach of a subscription. Compare `exact`, `branch` and `global` in the [weather station example](../guides/rooms.md).

## Check actions before startup

Suppose tabs appear and switch correctly, but dragging a tab has no effect. Run this check on the configuration object `config` before opening the window.

```js
const source = new Yoomount.bootstrap.RuntimeConfig({jsonObject: config});
const report = source.getLayoutDiagnostics();
console.table(report.issues.map(({severity, message}) => ({severity, message})));
```

Two tabs without a move command produce `missing-layout-command`. `details.path` shows where to add the entry, for example `layout.children[0].runtime.transport.accept.TABBED_PANE_MOVE_TAB`. Set it to `{family: "command"}`. If a declaration has the wrong family or room, look for `layout-command-route-mismatch`.

Startup also reports these warnings in the console. They count toward `summary.warnings` and still allow the window to open. Structural errors, such as duplicate addresses, set `healthy: false` and stop startup. In a running editor use `editor.config.getLayoutDiagnostics()`.

The check looks at initial tab groups, sliders, color pickers, splitters, lists, tables and trees. It covers common mouse and keyboard actions. Test commands for custom components and actions added later separately. If you override `runtime.transport`, declare the commands you need explicitly.

## Choose a queue

The default is asynchronous delivery on the page. For a separate Worker, serve its script alongside your other build assets. Pass the URL to the provider.

```js
const app = Yoomount.app.createYoomountApp();
const source = app.createUrlProvider({
    url: "./editor.json",
    queueTransport: {type: "worker", url: "./dist/queue-worker.js"}
});
await app.start(source);
```

For settings in memory use `app.createStaticProvider(config, {queueTransport})`. The Worker path resolves relative to the page, even if the JSON file lives in a different directory.

`{type: "local"}` is the default. `{type: "worker", url: "/dist/queue-worker.js"}` moves the queue to a Worker. See [delivery order and tradeoffs](../guides/queue.md).

## Recording and playback options

Place `automation` next to `layout`. In the [notebook](../../../examples/basic-editor/main.js), restrict recording to tab selection.

```json
{
  "automation": {
    "recordReplay": {
      "recorder": {
        "enabled": true,
        "mode": "macro-record",
        "logKey": "tour",
        "phases": ["send"],
        "allow": ["TABBED_PANE_SELECT_TAB"],
        "max": 50
      },
      "replay": {
        "allow": ["TABBED_PANE_SELECT_TAB"],
        "delayMs": 600
      }
    }
  }
}
```

| Field within `recordReplay` | Effect |
| --- | --- |
| `recorder.enabled` | Off by default |
| `recorder.mode` | `macro-record` selects actions for playback. For [tracing](../guides/messages.md) use `trace-all-bus` and select the families to record |
| `recorder.logKey` | Name of the in-memory bus log. Read this one with `bus.getRecordReplayLog("tour")` |
| `recorder.max` | Recent entries to keep, default 1000 |
| `recorder.phases` | Defaults to `send`. Add `dispatch` to diagnose delivery |
| `recorder.recordableFamilies` | Explicit set of families, e.g. `["command", "fact"]` to follow an action and its effects |
| `recorder.allow`, `replay.allow` | Separate message names for recording and playback. Empty lists can fall back to app and plugin rules |
| `replay.delayMs` | Pause after each step in milliseconds, default 0 |

Both sections can restrict message families (`allowFamilies`) and rooms (`allowRooms`). A message must pass every active filter. Exclude messages with `excludeNames`, `excludeFamilies` and `excludeRooms`.

In recording and playback filters, `"weather.north"` covers the branch, `"=weather.north"` matches the room itself and `"weather.north.*"` matches only direct children. [Plugin subscriptions](../guides/rooms.md) use a plain path with a separate `scope` field.

If your app uses workspace commands in `workspace.host`, try `presets: [{id: "workspace"}]` within `recordReplay`. The `allowlistProfile: "session"` option in `recorder` and `replay` includes opening and selecting a document and switching views. A regular `TabbedPane` uses its own `TABBED_PANE_*` commands. Keep explicit lists like the ones above for those.

[Inspect a recording before replay](../guides/replay.md) · [Troubleshooting](../troubleshooting.md) · [Startup API](api.md)
