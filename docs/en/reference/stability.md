# API stability

To create your first workspace, start with the functions in `app`. Keep the layout and plugin addresses with your application data. When upgrading, read the [changelog](../../../CHANGELOG.md) and the [1.x migration guide](../guides/migration.md).

| Surface | Intended use | What you can depend on |
| --- | --- | --- |
| Stable | Start an editor, save state, control built-in components and send messages | The [API reference](api.md), [configuration](config.md) and documented component methods such as [tab operations](../components/tabs.md) |
| Extensions | Build models, components, adapters, plugins, themes and drag programs | Public hooks in the guides. Test each extension with the version you ship |
| Experimental | Plan execution and development diagnostics | `planning`, [DevTools](../guides/devtools.md) and the shape of diagnostic records can change between releases |

Patch and minor updates preserve the stable API. A breaking change to this surface calls for a major version and migration notes. For example, subscribing with `addStateChangedListener` is a [documented operation](../guides/shared-model.md). How the model stores its listeners is an implementation detail.

## Choose one entry point per page

- A classic `dist/yoomount.js` script defines `window.Yoomount`.
- With a bundler, import the namespaces you use from `"yoomount"`. An existing `Yoomount.app` call also works with `import * as Yoomount from "yoomount"`.
- For a native browser module use `import {app} from "./dist/yoomount.mjs"` and link the stylesheet separately.

The component class you register and the factory you give it to should come from the same copy of the library.

## Keep saved data portable

Use `frame`, `bus` and `config` from startup. Address plugins via [the bus](../guides/rooms.md), style components through [roles](templates.md) and save a workspace with [frame.toConfig()](../guides/state.md).

Some additional exports exist for compatibility. Files under `src/`, private fields, generated class names and a theme's DOM structure can change. Keep them out of saved data and plugin protocols.
