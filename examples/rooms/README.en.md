# Rooms and subscriptions

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/rooms/` at the Loopback address printed by the server.

1. Click **Порт** (Port). All three observers receive a reading.
2. Click **Перевал** (Pass). The port dispatcher keeps the earlier reading while the northern desk and network log receive the new one.
3. Click **Бухта** (Bay). Only the log receives this one. The counters show 1, 2 and 3.
4. Choose **Подать сигнал** (Send a signal) and click the pass. The panel sends the event directly. There is no measurement command.

The [panel](panel.js) is a visible plugin. Its [manifest](panel.manifest.js) declares the outgoing command and event. The hidden stations and system observers live in [participants.js](participants.js). The page registers them on one bus.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/rooms.md)
