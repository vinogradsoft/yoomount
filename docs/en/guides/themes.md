# Create a theme

Imagine a reading app with a light daytime palette and a dark evening palette. On a phone, settings should fit below the cover. You also want a large percentage above the progress bar.

| What do you want to change? | Where to start |
| --- | --- |
| Colors, font, dimensions or spacing | Load your CSS after the Studio stylesheet |
| Column order or position of an existing panel | Set up a grid on the parent and add a media query |
| The meter's own markup | Replace `theme.templates.ProgressBar` |
| Where children go | Declare targets in the [parent template](theme-layout.md) |
| A single instance among similar panels | Set `roleOverrides` on that container or call `setRoleTemplate` |

Start with the [progress meter](../../../examples/custom-theme/README.en.md). For the whole window, open the [reader theme](../../../examples/theme-layout/README.en.md) and compare rearranging a grid with changing a template.

## Start with a palette

Load the styles in this order.

```html
<link rel="stylesheet" href="./dist/yoomount.css">
<link rel="stylesheet" href="./reader.css">
```

In `reader.css` set colors on `body` so the window and its children inherit them.

```css
body {
    --bg-body: #181d29;
    --bg-editor: #282e3c;
    --text: #eef1f6;
    --text-soft: #bdc6d8;
    --text-active: #ffffff;
    --accent: #a4efd3;
}
body.light {
    --bg-body: #f5f5f1;
    --bg-editor: #ffffff;
    --text: #172b35;
    --text-soft: #465a67;
    --text-active: #12212b;
    --accent: #096c5c;
}
```

Run `document.body.classList.toggle("light")` to switch palettes. To change one panel, set variables at its root. Check the [Studio stylesheet](../../../src/themes/studio/style.css) for the variables each element uses. For example, `--accent` affects the slider. The progress bar has its own background and needs a [separate rule](../../../examples/theme-layout/reader.css).

If your app loads styles through configuration, use `styles.css` at the root of the settings.

```json
{
  "styles": {
    "css": [{"rel": "stylesheet", "href": "./reader.css"}]
  }
}
```

Yoomount creates a `link` in `head`. Paths resolve relative to the page. Pick one loading method to avoid duplicate links. An `HtmlSurface` has its own document. See how the [poster](../../../examples/layout/poster.html) defines its palette.

## Replace a component template

Put the percentage above the progress bar. Replace the startup code on your [first page](../getting-started.md) with this block. Keep the Studio classes for the track and fill.

```js
const meter = Yoomount.theme.createDataRoleTemplate({
    html: `<section class="meter" data-ym-role="progress-bar-root" aria-label="Preparing the book">
        <strong>Preparing the book</strong>
        <output data-ym-role="progress-bar-label"></output>
        <div class="studio-progress-bar__track" data-ym-role="progress-bar-track">
            <div class="studio-progress-bar__value" data-ym-role="progress-bar-value"></div>
        </div>
    </section>`,
    roles: {
        label: "progress-bar-label",
        track: "progress-bar-track",
        value: "progress-bar-value"
    },
    requiredRoles: ["progress-bar-root", "label", "track", "value"]
});

const settings = {
    theme: {templatePack: "studio", templates: {ProgressBar: meter}},
    layout: {children: [{component: "ProgressBar", role: "center", state: {value: 40}}]}
};
const {frame} = await Yoomount.app.startYoomountApp(settings);
const [progress] = frame.getChildrenInRole("center");
```

Style the new wrapper in `reader.css`.

```css
.meter {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 1rem;
    margin: auto;
    width: min(28rem, 85vw);
}
.meter [data-ym-role="progress-bar-track"] { grid-column: 1 / -1 }
.meter [data-ym-role="progress-bar-value"] { background: var(--accent) }
```

Call `progress.setValue(75)` in the same module. The label, fill width and `aria-valuenow` should change together. The [button demo](../../../examples/custom-theme/main.js) updates the value on click.

Here `label`, `track` and `value` are internal parts of the meter. Its UI knows where to write text and which element to stretch. The role `center` belongs to the parent. The frame uses it to place the entire meter.

## Assemble a theme from multiple templates

When several screens share controls, keep their markup together. In the [reader](../../../examples/theme-layout/README.en.md), each file has a specific job.

- [theme.js](../../../examples/theme-layout/theme.js) defines the frame, panel and slider markup and maps child roles to targets.
- [reader.css](../../../examples/theme-layout/reader.css) sets colors, column widths, spacing and the switch to one column.
- [main.js](../../../examples/theme-layout/main.js) sets up the component tree, initial values and how the sliders affect the cover.

Use `theme.templatePack: "studio"` to start from the bundled pack. List your replacements by component type in `theme.templates`. Each entry **replaces the entire template** for that type. Keep all three internal parts of the meter. Components without overrides can use their built-in templates. Load the CSS separately.

## Check a theme before startup

Insert this check between creating `settings` and starting the app.

```js
const result = Yoomount.theme.diagnoseRuntimeThemeConfig(settings);
if (!result.healthy) {
    console.table(result.issues);
    throw new Error(result.issues[0].message);
}
```

Remove `data-ym-role="progress-bar-value"` from the HTML. The browser check should flag the missing role. Put it back and move the `output` below the bar. The text should still update because you kept its role.

Diagnostics check declared markers and selectors. Test dimensions, child placement and input in the running app. When replacing tabs or panels, preserve their [drag handles and drop zones](custom-dnd.md).

[Place child components](theme-layout.md) · [Template fields and component roles](../reference/templates.md)
