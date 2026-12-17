# Yoomount examples

[Русский](README.md) · [Documentation](../docs/en/README.md)

From the repository root, run `npm ci` once, then `npm run docs:dev`. Follow the terminal URL and choose **English → Examples**. Each example has a live demo, source files and a walkthrough. The running demos use Russian labels. The walkthroughs include the labels you need with their English meanings.

For the standalone examples, run `npm run dev` and follow the Loopback URL. Open `/examples/` on that server.

## Basics

| Example | Try this | Guide |
| --- | --- | --- |
| [Two tabs](basic-editor/README.en.md) | Write a draft, switch to Notes and come back. Drag a tab to change the order. | [`TabbedPane`](../docs/en/getting-started.md) |
| [Poster editor](layout/README.en.md) | Select a planet on the poster and change its color in the properties panel. | [`SplitPane`](../docs/en/guides/poster.md) |
| [Two notebooks](embedded/README.en.md) | Close one notebook and reopen it on the same tab while the other stays open. | [`app.mount`](../docs/en/guides/embedding.md) |
| [One model, two charts](shared-model/README.en.md) | Edit one evening temperature. Both charts read the same object. | [`AbstractModel`](../docs/en/guides/shared-model.md) |

## Extensions

| Example | Try this | Guide |
| --- | --- | --- |
| [Zoom control](custom-component/README.en.md) | Add a reset button to a slider and register your own class with the factory. | [`ComponentFactory`](../docs/en/guides/components.md) |
| [Progress meter](custom-theme/README.en.md) | Replace the markup and watch which parts of the meter change with each step. | [`ProgressBar`](../docs/en/guides/themes.md) |
| [Reader theme](theme-layout/README.en.md) | Move the settings below the book cover. Follow each role from configuration to the page. | [`Frame`](../docs/en/guides/theme-layout.md) |
| [Word counter](custom-plugin/README.en.md) | Mount a text field as an external plugin and write a few words in the note. | [`ExternalPluginHost`](../docs/en/guides/plugins.md) |

## Messages

| Example | Try this | Guide |
| --- | --- | --- |
| [Rooms and subscriptions](rooms/README.en.md) | Take readings at three weather stations. Predict which observers will hear each result. | [`Bus`](../docs/en/guides/rooms.md) |
| [Lazy plugin loading](lazy-plugin/README.en.md) | Send waypoints through a Worker and watch a surrogate hand the commands to the route planner. | [`DeferredPluginEndpoint`](../docs/en/guides/lazy-plugin.md) |
| [Record and replay](replay/README.en.md) | Record a series of tab switches and replay it with either a local queue or a Worker. | [`BusRecorder`](../docs/en/guides/replay.md) |
| [Signals from orbit](devtools/README.en.md) | Trace a command, find its recipient and replay a channel change. | [`DevTools`](../docs/en/guides/devtools.md) |

## Drag and drop

| Example | Try this | Guide |
| --- | --- | --- |
| [File drop zone](drag-and-drop/README.en.md) | Drop a file or choose one from disk. See which file types the zone accepts. | [`FileDropZone`](../docs/en/guides/drag-and-drop.md) |
| [Slide order](custom-dnd/README.en.md) | Rearrange the slides, cancel a drag and see what keeps the cover in first place. | [`DraggableProgram`](../docs/en/guides/custom-dnd.md) |
| [From catalog to schedule](dnd-conversion/README.en.md) | Turn a film card into a screening. Compare the models and see the schedule change. | [`DropZoneProgram`](../docs/en/guides/dnd-conversion.md) |
