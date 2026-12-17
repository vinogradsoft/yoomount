# Edit an exhibition poster

Open the [poster editor](../../../examples/layout/README.en.md) and click the orange planet. In the inspector, change **Цвет** (Color) from `coral` to `mint` and press **Set**. Now select the title and try `coral`. **Вернуть оригинал** reloads the original poster.

![The poster and its inspector](../../assets/editor.png)

## How the editor identifies an object

The [poster](../../../examples/layout/poster.html) is an HTML document. Each selectable object has a stable ID.

```html
<div class="planet" data-ym-node-id="planet" data-tone="coral" title="Planet"></div>
```

A CSS rule for `[data-tone="coral"]` defines a color. Add a fourth rule such as `[data-tone="night"] { color: #342475 }` to the poster. Select the headline and set its color to `night`. The inspector can already write the attribute.

## Follow the selection

1. `HtmlSurface` loads the document in a frame. A click finds the nearest element with `data-ym-node-id`.
2. The surface publishes `HTML_SURFACE_SELECTION_CHANGED` in `exhibition.design`. The inspector receives the description in that room.
3. **Set** sends `HTML_SURFACE_PATCH_NODE_ATTRIBUTES` to the surface named by `state.surfaceTarget`.
4. The surface updates the document. The node ID still identifies the edited element.

Compare `target` and `room` in [main.js](../../../examples/layout/main.js). For two posters on the same bus, give each surface a distinct `instanceId` and put each surface and inspector pair in its own room.

## Add another property

Add `{attribute: "aria-label", label: "Description", type: "text"}` to `properties.state.attributeControls`. Select a node, enter a description and inspect the element in the document frame. To persist the edit, save the document in your application before reloading.

[Arrange the panels](../components/layout.md) · [Understand rooms](rooms.md) · [Inspect an exchange](devtools.md)
