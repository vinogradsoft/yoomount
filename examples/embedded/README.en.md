# Two notebooks

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/embedded/` at the Loopback address printed by the server.

In **Белое море** (White Sea), choose **Маршрут** (Route). Click **Закрыть** (Close), then **Открыть** (Open). Clear **Запоминать вкладки при закрытии** (Remember tabs on close) and repeat. This time the notebook opens on **Дневник** (Journal). The **Алтай** (Altai) notebook has stayed open throughout.

Enable the checkbox again. Drag Route before Journal in Altai. Close and reopen Altai. Only that notebook keeps the new order.

Each editor in [main.js](main.js) has its own container and snapshot. In [pages.js](pages.js), both groups can use the same address because they live on separate buses.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/embedding.md)
