# From startup to the first click

Follow the [notebook](../../../examples/basic-editor/main.js) from the moment the browser loads `yoomount.js`. At this point the frame has yet to appear in `body`.

## Who creates the window?

The [entry point](../../../src/Yoomount.js) exposes the browser API. The [composition root](../../../src/bootstrap/YoomountCompositionRoot.js) selects the configuration source. [PlatformBootstrap](../../../src/bootstrap/PlatformBootstrap.js) reads settings, loads manifests, checks the tree and theme and creates the frame and bus.

[ComponentFactory](../../../src/bootstrap/ComponentFactory.js) resolves the string `TabbedPane` to a class. The component receives its initial state and children. Its parent uses its role to place it.

## Who handles a click?

1. A user clicks a tab header. The listener asks the group to select a document.
2. [TabbedPane](../../../src/components/TabbedPane.js) creates a command with the document ID. [Sender](../../../src/bus/Sender.js) adds message identifiers, passes the message to the recorder at `send` and puts it in the [queue](../guides/queue.md).
3. [BusDispatcher](../../../src/bus/BusDispatcher.js) receives the message body from the queue. It records `dispatch` before calling the [router](../../../src/bus/BusRouter.js).
4. The [adapter](../../../src/components/transport/TabbedPaneTransportAdapter.js) reads the message and calls `selectContext`.
5. The component selects the tab and synchronizes its contents. Subscribers hear about the new active document through `TABBED_PANE_ACTIVE_CONTEXT_CHANGED`.

During [playback](../guides/replay.md), [BusReplay](../../../src/bus/BusReplay.js) checks routes and resends commands through the same `Sender`. A click and a macro share the path from queue to component.

Use that path to decide where to make a change. A wrong next document after closing a tab points to tab logic. An inactive-looking header with the right document selected points to rendering or CSS. A command reaching a different window suggests checking addresses and route registration.

## What should you test?

Start with a model test for data changes and a DOM test for events, focus or template replacement. Use browser tests for dimensions, dragging, iframes and editor integration. See [contributing](../../../CONTRIBUTING.md) for commands.

For a public method change, start from the corresponding [example](../../../examples/README.en.md). If it requires a private module import, check the [public exports](../../../src/public/).
