# From catalog to schedule

Run `npm ci` and `npm run dev` from the repository root. Open `/examples/dnd-conversion/` at the Loopback address printed by the server.

1. Drag **Перигей** (Perigee) below **После дождя** (After the Rain). This changes the catalog order.
2. Drag **Тихий берег** (Quiet Shore) into the schedule. The screening starts at 18:00. Enable the discussion to finish at 18:34.
3. Hold After the Rain over the first screening. The preview shifts the schedule by 21 minutes. Press **Esc** to restore it.
4. Enable **Оставлять фильм в каталоге для повторного показа** (Keep the film in the catalog) and add After the Rain twice. Select **Показать модели** (Show models). Add a discussion to one screening and compare all three objects.

**+** appends a screening. Arrows reorder each list. **Начать заново** (Start over) restores the catalog. Follow the drop in [programs.js](programs.js) and the model conversion in [components.js](components.js).

[Page](index.html) · [Entry point](main.js) · [Guide](../../docs/en/guides/dnd-conversion.md)
