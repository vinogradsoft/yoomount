# One model, two charts

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/shared-model/` at the Loopback address printed by the server.

1. Wednesday evening starts at 24 °C. Click **+** on the left. The evening tick and the point on the line both rise one degree.
2. Select Friday (**Пт**) on the right. Click **−**. Both charts should show 18 °C.
3. Click **Отключить линию** (Disconnect line). The subscriber count drops to one while the model comparison stays `true`.
4. Edit the temperature and bring the line back. It immediately shows the new value. Click **+** again and check that it rises exactly one degree.

The readings are fictional and live in one [Week](model.js) instance. Two [Chart](charts.js) components subscribe as they enter the document. Each has its own way of drawing the readings.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/shared-model.md)
