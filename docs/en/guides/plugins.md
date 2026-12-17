# Build a word counter plugin

Open the [note](../../../examples/custom-plugin/README.en.md) and type “My first note”. The count below the field should be 3. Each run of non-whitespace characters counts as one word. Try changing that rule.

## Find the moving parts

| File | What to edit |
| --- | --- |
| [counter.manifest.js](../../../examples/custom-plugin/counter.manifest.js) | Name, version and supported integration profile |
| [counter.js](../../../examples/custom-plugin/counter.js) | Input field, event handling and cleanup |
| [main.js](../../../examples/custom-plugin/main.js) | Position, instance address and loading paths |
| [notes.css](../../../examples/custom-plugin/notes.css) | Appearance of the note |

## Connect a script to its host

`plugins.catalog` supplies two URLs. `manifestRef` loads a module with a default export. `self.src` loads a classic script. The example builds both URLs relative to `import.meta.url` so you can move the entire folder.

The manifest sets `identity.id` to `WordCounter`. The script exposes a factory under that name.

```js
window.WordCounter = {
    createPlugin: context => new WordCounter(context)
};
```

The factory receives the instance details. The application's `plugins.assembly` specifies `target: {pluginId: "WordCounter", instanceId: "draft"}`. Use that same address in `ExternalPluginHost.state.target`. The host itself has its own address, `NotesHost / notes`.

With `activation.eager: false` this plugin loads on demand. The `dom-bound` profile means it needs a place on the page. The manifest declares support for that profile and the host chooses it in `state.runtimeProfile`.

The counter is needed as soon as the note is visible. The [route planner](lazy-plugin.md) loads on its first command instead. A surrogate accepts more points while the script downloads. To connect a panel to another plugin, see [weather stations](rooms.md). A visible panel sends a command, a hidden station handles it and system observers receive the result.

## Keep the note across mounts

`DomBoundExternalPlugin` calls `onMount(element)` when the host is attached to the page. Find the `textarea` there, restore the value and listen for input. Remove the handler in `onUnmount`. A later mount may supply a different element.

`this.text` survives an element replacement as long as the plugin instance lives. Save it to application storage for persistence between sessions. If a third-party editor needs the container dimensions, update them in `onLayout`.

## Count characters instead

Replace the word count inside `update` with this code to count Unicode code points excluding whitespace.

```js
const count = Array.from(this.text.replace(/\s/gu, "")).length;
output.textContent = `Characters excluding spaces — ${count}`;
```

Try an empty string, then add a few words separated by several spaces. The manifest and layout can stay as they are.

See the [Monaco integration playground](../../../playground/README.md) for a larger editor. To customize an existing control, you can also [register a component](components.md).
