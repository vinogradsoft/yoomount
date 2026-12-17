# Get type hints for your configuration

A slider expects a number. A document has a `contextId` and a plugin has an `instanceId`. Let your editor catch those mix-ups before opening the page. The [package](../getting-started.md) includes declarations and two JSON schemas.

## JavaScript

With JSDoc support you can annotate just the configuration. Try changing `55` to `"55"`. You should see the type error as you edit.

```js
// @ts-check
/** @type {import("yoomount").YoomountConfig} */
const settings = {
    layout: {children: [
        {component: "Slider", role: "center", state: {value: 55, step: 5}}
    ]}
};
```

Once you choose `Slider` as the component, the editor can suggest `min`, `max`, `value` and `step` in its state.

## TypeScript

Use `satisfies` to check the shape and retain the inferred type. Narrow the child to its component class before calling its specific methods.

```ts
import {app, components, type YoomountConfig} from "yoomount";
import "yoomount/yoomount.css";

const settings = {
    layout: {children: [
        {component: "ProgressBar", role: "center", state: {value: 55}}
    ]}
} satisfies YoomountConfig;

const {frame} = await app.startYoomountApp(settings);
const [child] = frame.getChildComponents();
if (child instanceof components.ProgressBar) child.setValue(80);
```

A custom name needs two registrations. Extending `ComponentStates` tells TypeScript which fields your component accepts. Registering a constructor with the factory tells the running application what to create.

```ts
import {app, bootstrap, components, type YoomountConfig} from "yoomount";

declare module "yoomount" {
    interface ComponentStates {
        ZoomControl: {step?: number};
    }
}

class ZoomControl extends components.Slider {}
const componentFactory = new bootstrap.ComponentFactory({ZoomControl});
const editor = app.createYoomountApp({
    bootstrap: new bootstrap.PlatformBootstrap({componentFactory})
});

const config = {
    layout: {children: [{component: "ZoomControl", role: "center", state: {step: 5}}]}
} satisfies YoomountConfig;

await editor.start(config);
```

The [custom component guide](components.md) adds behavior to this slider. The declarations cover the core [public surface](../reference/api.md) and documented extension points. Some experimental exports have less detailed types.

## JSON files

For an `editor.json` next to your `node_modules` folder, set the schema path relative to the file itself.

```json
{
  "$schema": "./node_modules/yoomount/dist/yoomount.schema.json",
  "layout": {
    "children": [
      {"component": "ProgressBar", "role": "center", "state": {"value": 55}}
    ]
  }
}
```

Use `./node_modules/yoomount/dist/plugin.schema.json` for a plugin manifest. Both files are also generated in `dist/` by `npm run build`.

The layout schema lists the built-in factory's components. For your own components, use an augmented TypeScript declaration or extend the schema in your application. The schema can check a field's type. To find a missing command or a repeated address, run [layout diagnostics](../reference/config.md).
