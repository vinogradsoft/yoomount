# Place children in a theme

A reader window contains a book cover, a progress bar and two sliders. On a laptop, settings fit to the right. On a phone, you want them below the cover. You might also want to move the progress bar next to the sliders. Which changes belong in CSS and which in the template?

Open the [reader theme](../../../examples/theme-layout/README.en.md). Change the reading percentage, then try both switches.

![Progress sits below the cover with settings on the right. A table below the window lists the roles and target nodes](../../assets/theme-layout.png)

- **Панель снизу** (Panel below) changes the CSS grid. The row `Frame.right → reader-tools` stays the same. At widths up to 680px the panel moves down automatically.
- **Шкала под настройками** (Progress below settings) changes the frame template. The `ProgressBar` row switches from `book-progress` to `tools-progress`. The value survives.

## Read a placement rule

Take `Frame.right → reader-tools`. The panel's parent is the frame. The panel declares `role: "right"` in its configuration. The frame looks up `right` in **its own template**, gets the selector `[data-ym-role="reader-tools"]` and inserts the panel into the matching element. CSS determines that element's position on screen.

You may also see `role="progressbar"` in HTML. That is an accessibility role. Yoomount places the meter through the configuration's `role` field and the parent's selector.

One level deeper, the panel becomes the parent.

| Child | Parent choosing the target | Child's `role` | Parent's `data-ym-role` |
| --- | --- | --- | --- |
| `ProgressBar` | `Frame` | `center` | `book-progress` |
| `TopBar` | `Frame` | `right` | `reader-tools` |
| Both `Slider` components | `TopBar` | `controls` | `reader-fields` |

Both sliders use the same role. In `reader-fields` they appear in `children` order, reading percentage first and hue second. We chose the name `controls` for this particular panel.

## 1. Build the tree

Start with a [page that loads the JS and CSS](../../../README.md). Replace the startup code in its `<script type="module">` with the next three JavaScript blocks in order.

```js
const layout = {
    children: [
        {component: "ProgressBar", role: "center", state: {value: 42}},
        {component: "TopBar", role: "right", children: [
            {component: "Slider", role: "controls", state: {label: "Read, %", value: 42}},
            {component: "Slider", role: "controls", state: {label: "Hue, °", max: 360, value: 191}}
        ]}
    ]
};
```

Startup creates the frame. Its children go in `layout.children`. The panel's children belong in `TopBar`'s own `children`. If you put a slider next to the panel at the same level, the frame will look for `controls`.

## 2. Leave room for children in the HTML

```js
const {createDataRoleTemplate} = Yoomount.theme;

function readerFrame(progressTarget) {
    return createDataRoleTemplate({
        html: `<main class="reader" data-ym-role="frame-root">
            <section>
                <h1>North</h1>
                <div data-ym-role="book-progress"></div>
            </section>
            <aside>
                <div data-ym-role="reader-tools"></div>
                <div data-ym-role="tools-progress"></div>
            </aside>
        </main>`,
        roles: {center: progressTarget, right: "reader-tools"},
        defaultRole: "center",
        requiredRoles: ["frame-root", "book-progress", "tools-progress", "reader-tools"]
    });
}

const toolbar = createDataRoleTemplate({
    html: `<section data-ym-role="top-bar-root">
        <h2>Book settings</h2>
        <div data-ym-role="reader-fields"></div>
    </section>`,
    roles: {controls: "reader-fields"},
    defaultRole: "controls"
});
```

In `roles` the keys are names the parent understands. For `createDataRoleTemplate` the values are `data-ym-role` markers. The helper turns each marker into a CSS selector. A [plain object or JSON template](../reference/templates.md) uses complete selectors instead.

The frame leaves two empty spaces for the progress bar. `progressTarget` selects one of them. The progress bar keeps the role `center` and remains a child of `Frame` even when it appears below the settings.

**Every configured child needs a non-empty `role`.** `defaultRole` helps when adding children from JavaScript. For example, `frame.add(new Yoomount.components.ProgressBar())` can use `center` here. When reading a `children` array, configuration validation catches a missing role before the window opens.

## 3. Connect the theme

```js
const theme = {
    templatePack: "studio",
    templates: {Frame: readerFrame("book-progress"), TopBar: toolbar}
};
const settings = {name: "Reader", theme, layout};
const report = Yoomount.theme.diagnoseRuntimeThemeConfig(settings);
if (!report.healthy) throw new Error(report.issues[0].message);

const {frame} = await Yoomount.app.startYoomountApp(settings);
const [progress] = frame.getChildrenInRole("center");
const [tools] = frame.getChildrenInRole("right");
const [read, hue] = tools.getChildrenInRole("controls");
read.getModel().addStateChangedListener({
    stateChanged() { progress.setValue(read.getValue()); }
});
hue.getModel().addStateChangedListener({
    stateChanged() { document.body.style.setProperty("--accent", `hsl(${hue.getValue()} 70% 65%)`); }
});
```

`Frame` names a component type. You can choose another app name in place of `Reader`. This version uses the Studio templates for `ProgressBar` and `Slider`. The [full theme](../../../examples/theme-layout/theme.js) also customizes the slider markup.

## 4. Position the regions

Load these rules after `yoomount.css`. The second slider changes the accent here. In the [complete demo](../../../examples/theme-layout/main.js) it changes the hue of the cover.

```css
body { --accent: hsl(191 70% 65%) }
.reader {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 18rem;
    gap: 1rem;
    height: 100%;
    overflow: auto;
    padding: 1rem;
}
.reader > * { min-width: 0; min-height: 0; overflow: auto }
[data-ym-role="reader-fields"] { display: grid; gap: 1rem }
[data-ym-role="tools-progress"]:not(:empty) { margin-top: 1rem }

@media (max-width: 680px) {
    .reader { grid-template-columns: minmax(0, 1fr); align-content: start }
}
```

The grid has two direct children, `section` and `aside`. On wide screens the first takes the remaining space and the second takes `18rem`. On narrow screens they stack. `tools.getRole()` still returns `"right"`.

Studio disables page scrolling by default for a full-page editor. The grid here has an explicit height. `minmax(0, 1fr)` allows the first column to shrink around wide content such as a table. In nested flex or grid layouts, check `min-width` and `min-height` on every ancestor. Decide which region should scroll.

## Move the bar while the app is running

Run this line after startup. The progress bar should appear below the sliders.

```js
frame.setRoleTemplate(readerFrame("tools-progress"));
```

The UI rebuilds the frame root and places existing children by role. Check `progress.getValue()` and `progress.getRole()`. Change the percentage again. Call `frame.setRoleTemplate(null)` to restore the theme template.

Look up internal elements again after switching. A reference to the old `aside` now points at a detached node. The example listens to the slider model, so that subscription still works.

## Override just one target in configuration

For a window that always shows progress below the controls, insert this line **before startup** in step 3.

```js
layout.roleOverrides = {center: '[data-ym-role="tools-progress"]'};
```

`roleOverrides` takes precedence over the template. Every frame child with role `center` goes to `tools-progress` even when the theme chooses `book-progress`. For a nested container, put `roleOverrides` beside its own `children` and use a selector inside that container.

The choice appears in `frame.toConfig().layout.roleOverrides`. A template selected with `setRoleTemplate` and CSS classes on the page need separate storage. Save the chosen theme variant alongside the [workspace state](state.md).

## Find a misplaced panel

Trace the path from the tree to the DOM after step 3.

```js
const [panel] = frame.getChildrenInRole("right");
const target = frame.getRoleTarget("right");
const fields = panel.getRoleTarget("controls");
console.log(target?.contains(panel.getHtml().get()));
console.log(fields?.children.length);
```

Expect `true` and `2`. If the tree lacks the panel, check the nesting of `children`. If it exists but is invisible, check its selector, dimensions and scrolling. See the [template reference](../reference/templates.md) for precedence and errors. Use [SplitPane](../components/layout.md) for a draggable divider.
