# Record and replay

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/replay/` at the Loopback address printed by the server.

Click **Начать запись** (Start recording), choose **Заметки** (Notes), **Источники** (Sources) and **Черновик** (Draft), then click **Остановить** (Stop). Open another tab and click **Повторить** (Replay). The group returns to the starting document and replays all three commands. Below the tabs you can see each command and the fact it causes.

The demo records tab changes only. Clicking the active tab adds no step. Recording stops at twelve steps and a new recording replaces the previous one. Switching to **Worker** reloads the page with a [different queue](../../docs/en/guides/queue.md). Make a fresh recording there.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/replay.md)
