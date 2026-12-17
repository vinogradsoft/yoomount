<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/brand/yoomount-dark.svg">
  <img src="docs/assets/brand/yoomount.svg" alt="Yoomount" width="292">
</picture>

[![CI](https://github.com/vinogradsoft/yoomount/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vinogradsoft/yoomount/actions/workflows/ci.yml)
[![ISC](https://img.shields.io/badge/license-ISC-2015ff)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-types_included-3178c6)](types/index.d.mts)

**English** · [Русский](README.ru.md)

**Yoomount** is a JavaScript library for building editors in the browser. Give it a container and a description of your workspace. It creates the tabs, split panes and tool panels. You bring the documents, data models and editing tools.

[Documentation](https://vinogradsoft.github.io/yoomount/en/) · [15 live examples](https://vinogradsoft.github.io/yoomount/en/examples/) · [Get started](#a-notebook-with-two-tabs) · [Public API](docs/en/reference/api.md) · [DevTools](docs/en/guides/devtools.md)

Install the [Yoomount 2 release candidate](https://www.npmjs.com/package/yoomount/v/2.0.0-rc.0) in your application, then [import the module and CSS](#using-a-bundler).

```sh
npm install yoomount@next
```

The default `npm install yoomount` still installs 1.x. If you are upgrading, [check the changes to imports, styles and startup](docs/en/guides/migration.md).

![A poster editor with a canvas, a movable divider and an inspector for the selected headline](docs/assets/editor.png)

In the [poster editor](examples/layout/README.en.md), select the striped planet. Change the color from `coral` to `mint` and click **Set**. The inspector sends a command to the selected canvas. Both panels can move or change independently.

## Try it locally

To run the examples locally, use Node.js 22.22.2+ on the 22.x line or 24.15+ on the 24.x line, with npm.

```sh
git clone https://github.com/vinogradsoft/yoomount.git
cd yoomount
npm ci
npm run dev
```

Open the **Loopback** URL printed by the server. Each [example](examples/README.en.md) is a standalone page. To read the guides alongside live examples and their source files, run `npm run docs:dev` from the repository root. Follow the printed URL and select **English** in the language menu. The walkthroughs include translations of the Russian demo controls.

## A notebook with two tabs

Run `npm run build`. Copy `dist/yoomount.js` and `dist/yoomount.css` into a `dist` directory on your site. Save the following page next to that directory and serve it over HTTP.

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>My notebook</title>
<link rel="stylesheet" href="./dist/yoomount.css">
<body>
<div id="notebook" style="height: 360px"></div>
<script src="./dist/yoomount.js"></script>
<script type="module">
    const tabs = {
        component: "TabbedPane",
        role: "center",
        runtime: {
            pluginId: "Notebook",
            instanceId: "notebook",
            transport: {accept: {
                TABBED_PANE_SELECT_TAB: {family: "command"},
                TABBED_PANE_CLOSE_TAB: {family: "command"},
                TABBED_PANE_MOVE_TAB: {family: "command"}
            }}
        },
        state: {
            activeContextId: "draft",
            contexts: [
                {contextId: "draft", title: "Draft"},
                {contextId: "notes", title: "Notes"}
            ]
        }
    };
    const editor = await Yoomount.app.mount("#notebook", {layout: {children: [tabs]}});
</script>
</body>
</html>
```

Select **Notes** and drag it to the left of **Draft**. The tabs are empty until you give each one a `content` component. See the [notebook source](examples/basic-editor/main.js) for two editable pages. Call `editor.destroy()` when you remove the editor from your application.

## Using a bundler

After installing `yoomount@next`, import the module and stylesheet in your application's entry point. The package includes [TypeScript declarations and JSON schemas](docs/en/guides/types.md). It has no runtime dependencies.

```js
import {app} from "yoomount";
import "yoomount/yoomount.css";

const editor = await app.mount("#workspace", {
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 65}}]}
});
```

Give the host element a height. See [JavaScript, React and Vue](docs/en/guides/frameworks.md) for mounting an editor in an existing application. Each mount owns its bus, theme and drag handlers. The [two-notebook example](examples/embedded/README.en.md) shows how to take a snapshot with `editor.frame.toConfig()` and restore it on a later mount.

## Explore the examples

| If you want to… | Open |
| --- | --- |
| Render one data model through two independent views | [Temperature charts](examples/shared-model/README.en.md) |
| Reorder an item or turn it into a different component when dropped into a second container | [Film festival schedule](examples/dnd-conversion/README.en.md) |
| Create a component or change how a theme positions children | [Zoom control](examples/custom-component/README.en.md) and [reading layout](examples/theme-layout/README.en.md) |
| Route commands and events to different sets of plugins | [Weather stations](examples/rooms/README.en.md) |
| Buffer commands while the plugin loads on demand | [Route planner](examples/lazy-plugin/README.en.md) |
| Record and replay a sequence using the local queue or a Worker | [Tab tour](examples/replay/README.en.md) |
| Inspect a component tree and trace a command through the bus | [Yoomount DevTools](examples/devtools/README.en.md) |

The [IDE playground](playground/README.md) uses Monaco to exercise shared documents, moving tabs and splitting groups. Run `npm run dev:ide` to try it. Monaco is a development dependency and stays out of the package.

[API stability](docs/en/reference/stability.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [ISC license](LICENSE)
