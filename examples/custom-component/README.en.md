# Zoom control

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/custom-component/` at the Loopback address printed by the server.

Move the slider and click **Сбросить** (Reset). The value returns to 100%.

Change the range in the `ZoomControl` constructor. Choose bounds and a step that include 100. Once registered, your class can be used alongside built-in controls with `component: "ZoomControl"`.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/components.md)
