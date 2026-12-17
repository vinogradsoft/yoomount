# Slide order

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/custom-dnd/` at the Loopback address printed by the server.

1. Drag **Луна** (Moon) by its picture to the right edge of **Марс** (Mars). The strip previews the new position while the line below still shows the original model order.
2. Release the mouse. The log shows `drop` and the two slides trade places.
3. Begin a second move and press **Esc**. The order stays the same. Try dropping before the cover to see a red border.
4. Use the arrow buttons below the picture. They follow the same rules. Changes last until you reload.

See [programs.js](programs.js) for the drag, validation and preview methods, [main.js](main.js) for the strip and [slides.css](slides.css) for the allowed and rejected states.

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/custom-dnd.md)
