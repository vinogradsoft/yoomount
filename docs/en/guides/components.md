# Add a reset action to a slider

In the [zoom example](../../../examples/custom-component/README.en.md), use the keyboard to move between 25% and 200%, then press **Сбросить** (Reset). The slider already knows how to handle the range, keyboard input and value label. Your component just needs to define what reset means.

## Add the behavior

```js
class ZoomControl extends Yoomount.components.Slider {
    constructor() {
        super({label: "Zoom, %", min: 25, max: 200, step: 25, value: 100});
    }

    resetZoom() {
        this.setValue(100);
    }
}
```

The button calls `resetZoom()`. Calling `setValue` updates the model and the number on screen. Editing the HTML field alone leaves the model with the old value, which reappears on the next render.

## Register the name

```js
const {ComponentFactory, PlatformBootstrap} = Yoomount.bootstrap;
const factory = new ComponentFactory({ZoomControl});
const bootstrap = new PlatformBootstrap({componentFactory: factory});
const {frame} = await bootstrap.start({
    layout: {children: [{
        component: "ZoomControl",
        role: "center",
        runtime: {pluginId: "Zoom", instanceId: "canvasZoom"}
    }]}
});
```

The factory still recognizes the built-in components. The new key `ZoomControl` is the value to use in `component`. The factory calls the constructor without arguments. Configuration `state` is applied as the component is built.

Find the button handler in [main.js](../../../examples/custom-component/main.js). Try a step of 10 and count from the lower bound of 25. If reset must land exactly on 100, choose bounds and a step that include 100. For type hints, [extend ComponentStates](types.md).

## Start from a model when a control needs a new shape

Pick an operation that other code should call, such as `setValue`. Store the persistent data in a model. Have input handlers call component methods and let the view read the model to update [template roles](themes.md).

See [one model with two chart views](shared-model.md) for a complete example. You can change how one chart renders without editing the model.
