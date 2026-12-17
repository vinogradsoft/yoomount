# Troubleshooting

## The page is empty

With a classic script, run `typeof window.Yoomount` in the console. Expect `"object"`. If you see `"undefined"`, check the script URL and loading order. If the library loaded, wrap `await Yoomount.app.startYoomountApp(config)` in `try/catch` to see startup errors.

`startDefault()` creates an empty frame. Add at least one child in `layout.children`. A full-page `Frame` goes directly in `body`. To [embed an editor](guides/embedding.md), give its container a height and use `app.mount`.

## Everything looks like a column of text

Check the response for `yoomount.css` in Network. It should contain CSS. An HTML response often means a fallback page handled the request. Recheck paths starting with `/` after moving a site to a subdirectory.

## A panel disappeared after replacing a template

Check `parent.getChildrenInRole("right")` with your container and role. If the component appears there, inspect `parent.getRoleTarget("right")`. Check that it is the expected element with nonzero width and height. The parent's `roleOverrides` take precedence over the theme selector.

`missing target selector for child role` means the new template lacks a selector for an occupied role. Follow the [placement guide](guides/theme-layout.md) from configuration to DOM.

## Tabs fail to switch or move

Look for `[Yoomount]` warnings at startup or call `editor.config.getLayoutDiagnostics()`. Without a suitable route, the group rejects the action and preserves the order. For `layout-command-route-mismatch` compare the command room with the group's `runtime.room`. See [reading the report](reference/config.md).

If the console says `not registered`, find the command name on that line. `TABBED_PANE_SELECT_TAB` selects a tab. `TABBED_PANE_MOVE_TAB` reorders tabs. Verify that `runtime.transport.accept` on the intended `TabbedPane` contains `family: "command"` for each action. Compare the [two notebooks](../../examples/embedded/pages.js).

## Tabs work only with the local queue

Confirm that `queue-worker.js` loaded and check for `DataCloneError`. Send identifiers in place of DOM nodes and functions. Compare `send` and `dispatch` in the [trace](guides/messages.md). The [Worker guide](guides/queue.md) helps separate delivery problems from handler errors.

## Replay skips steps or the log keeps growing

Stop recording with `bus.setRecorderConfig(null)` and copy the array before playback. Compare the sequence length with `replayableCount` from `Yoomount.bus.createBusReplayPreflight(bus, records)`. Look in `skipped` for each reason. Use the [three-switch example](guides/replay.md) to check filters and starting state.

## A card cannot be picked up or dropped

Check `data-dnd-draggable` on the card root and the result of `dragCondition`. If a `data-dnd-draghandle` exists, start the movement there.

For a moving card without feedback, compare `item.getName()` with the zone's `getAcceptable()` list. Match the zone name to the first argument to `setDropZoneProgram`. The [DnD reference](reference/dnd.md) includes diagnostics for both ends.

## The selection inspector shows the wrong page

Compare the panel and canvas `room` values. Check that `surfaceTarget.instanceId` matches the intended canvas's `runtime.instanceId`. If selection never changes, check for unique `data-ym-node-id` values in the HTML.

## A plugin never appears

Check Network for the manifest and script. A lazy plugin may request the script only when its panel becomes visible. Match `identity.id`, factory name and `target.pluginId`. Give the host and plugin different `instanceId` values. Follow the [word counter files](guides/plugins.md).

For [message-triggered loading](guides/lazy-plugin.md), inspect `bus.getDeferredPluginRuntime().getByInstanceId(instanceId)`. In `deferred` check the command name, room and target. In `activating` check the script request and `bufferedCount`. In `failed` read `lastActivationError`.

## Check settings before startup

```js
const config = new Yoomount.bootstrap.RuntimeConfig({jsonObject: settings});
console.table(config.getLayoutDiagnostics().issues);
console.table(config.getPluginAssemblyDiagnostics().issues);
console.table(config.getThemeDiagnostics().issues);
```

Use your startup object as `settings`. If you can reproduce a library problem, include a minimal configuration, browser and library versions, steps and expected result in an [issue](https://github.com/vinogradsoft/yoomount/issues). Remove personal data and private documents first.
