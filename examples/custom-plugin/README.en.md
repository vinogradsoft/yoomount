# Word counter

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/custom-plugin/` at the Loopback address printed by the server.

Replace the text in the note with three words, then clear it. The count updates on every input event. Try several spaces between two words.

Compare the name in the [manifest](counter.manifest.js) with the [factory](counter.js). To count characters instead, change the `update` function.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/plugins.md)
