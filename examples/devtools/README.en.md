# Signals from orbit

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/devtools/` at the Loopback address printed by the server.

1. Choose **Марс** (Mars) and click **Принять сигнал** (Receive signal). The data is simulated.
2. In **Timeline** select `RECEIVE_SIGNAL`. Find the `SIGNAL_RECEIVED` reply. In **Rooms** open `space.radio` and compare the command owner with the fact subscriber.
3. Switch to **Вега** (Vega). In **Replay**, select only the move to Mars and click **Повторить** (Replay). The channel changes and the signal count stays the same.
4. Disconnect DevTools. The receiver continues working.

The page attaches the inspector to a running editor. [receiver.js](receiver.js) defines the tabs, receiver and subscriber.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/devtools.md)
