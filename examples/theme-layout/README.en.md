# Reader theme

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/theme-layout/` at the Loopback address printed by the server.

1. Change the reading percentage and cover hue with the sliders.
2. Choose **Панель снизу** (Panel below) or narrow the window to 680px. CSS rearranges the grid. The panel still uses `Frame.right → reader-tools`.
3. Choose **Шкала под настройками** (Progress below settings). The `ProgressBar` target changes from `book-progress` to `tools-progress`. Adjust the percentage again.
4. Switch to the light palette. Both the layout and the values survive.

Follow the component tree in [main.js](main.js), the child targets in [theme.js](theme.js) and the grid breakpoint in [reader.css](reader.css).

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/theme-layout.md)
