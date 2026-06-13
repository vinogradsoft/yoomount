# Yoomount

Yoomount is a browser runtime for building visual editor shells from reusable
MVC-style components, runtime plugins, message rooms and declarative layout
configuration.

The platform is intentionally generic: a `TabbedPane`, `Palettes`, `DockArea`,
`SplitPane`, `ExternalPluginHost`, `Table`, `Tree`, `List`, `Slider`,
`ProgressBar`, `ColorPicker` or any custom component can appear multiple times
in one runtime. Components communicate through routed messages and rooms instead
of relying on global singleton identity.

## Public Runtime Surface

The package surface is narrow by design:

- `dist/yoomount.js` is the browser runtime bundle.
- `dist/queue-worker.js` is the default queue transport worker asset.
- `Yoomount.*` is the browser API exposed by the bundle:
  - `Yoomount.app`
  - `Yoomount.bootstrap`
  - `Yoomount.bus`
  - `Yoomount.components`
  - `Yoomount.planning`
  - `Yoomount.theme`
- `src/*`, `tests/*`, `smoke/*`, `scripts/*`, `docs/work/*`, `src/dev/*`,
  `src/dev-local.js` and `dist/dev-*` are not package API.

Use source imports only while developing this repository. Downstream projects
should consume the built runtime bundle.

## Install/Consume Shape

The expected downstream shape is:

```html
<script src="/node_modules/yoomount/dist/yoomount.js"></script>
<script>
  const {app, components, bus, theme} = window.Yoomount;
</script>
```

The queue worker path is usually passed through runtime/bootstrap config:

```js
{
  queueTransport: "node_modules/yoomount/dist/queue-worker.js"
}
```

## Commands

```bash
npm install
npm run build
npm run smoke:package
npm test
```

Important commands:

- `npm run build` builds the reusable core only: `yoomount` and `queue-worker`.
- `npm run build:dev` builds core plus explicit dev/reference bundles.
- `npm run dev` starts the local dev/reference server.
- `npm run smoke:package` builds, packs, installs into a temporary consumer and
  loads `dist/yoomount.js` from `node_modules/yoomount` in headless Chrome.
- `npm run smoke:external` checks the external wrapper authoring baseline.
- `npm run smoke:markdown` checks the desktop markdown/Monaco reference.
- `npm run smoke:dnd` checks the current DnD acceptance baseline.

Webpack size warnings for `dist/yoomount.js` are currently expected. They are a
tracking signal, not a build failure.

## Dev And Reference Code

`src/dev/*`, Monaco wrappers and local dev bootstrap files are reference code for
validating integration scenarios. They are not platform core and must not become
runtime dependencies.

External UI frameworks such as React, Vue, Monaco or React Flow should live in
external plugin bundles or dev/reference entries. The core runtime stays
framework-agnostic.

Tracked examples live under:

- `examples/env`
- `examples/plugins`

Local-only files such as `src/dev-local.js`, `index.html`, `dist/*` and
`docs/work/*` are intentionally ignored.

## Architecture Docs

- [Platform runtime](docs/platform-runtime.md)
- [Component architecture](docs/component-architecture.md)
- [Component authoring](docs/component-authoring.md)
- [Template contract](docs/template-contract.md)
- [DnD contract](docs/dnd-contract.md)
- [North-star roadmap](docs/ru/north-star-roadmap.md)

## Current Baseline

Before treating a change as ready, run at least:

```bash
npm test
npm run build
npm run smoke:package
```

For DnD or real browser interaction changes, also run the relevant smoke command
from `package.json`.
