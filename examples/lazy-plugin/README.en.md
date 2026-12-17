# Lazy plugin loading

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/lazy-plugin/` at the Loopback address printed by the server.

1. Open Network and reload the demo. Look for `route.manifest.js` and `queue-worker.js`. The browser has no need for `route.js` yet.
2. Click **Отправить 4 точки** (Send 4 points). Four commands sit in the buffer during the teaching pause. Leave the selection as it is for the first run.
3. Wait or click **Пропустить паузу** (Skip pause). The plugin connects the four points in order and reports 4.96 km.
4. Add a point. Its command crosses the Worker once. The first commands took two trips, one to the surrogate and one to the loaded plugin.

To see normal timing, click **Начать заново** (Start over), clear the pause checkbox and choose a point. The [manifest](route.manifest.js) describes buffering, [route.js](route.js) calculates the distance and [pause.js](pause.js) delays only the registration request. Yoomount handles buffering and redelivery.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/lazy-plugin.md)
