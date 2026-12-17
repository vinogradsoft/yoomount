# Create a different component on drop

A film in a festival catalog has a director, year, poster and running time. To schedule it you only need the title and duration. Each screening also has a discussion option. The first screening might include a Q&A with the director. The second can lead straight into the next movie.

One drag gesture can support both tasks. Drop a film in the catalog to rearrange it. Drop it into the schedule to create a new component at that position with a model of its own.

## Try the festival planner

Open [From catalog to schedule](../../../examples/dnd-conversion/README.en.md). The films are fictional.

1. Drag **Перигей** (Perigee) to the end of the catalog. It keeps all its fields.
2. Drag **Тихий берег** (Quiet Shore) into the empty schedule and turn on **Обсуждение +10 мин** (Discussion). The film runs for 24 minutes, so the program ends at 18:34.
3. Enable **Оставлять фильм в каталоге для повторного показа** (Keep the film in the catalog). Add **После дождя** (After the Rain) second. Pick it up from the catalog again and hold it over the top edge of the first screening.

![A dotted ticket previews a second copy of After the Rain at the start, shifting Quiet Shore to 18:21](../../assets/dnd-conversion.png)

Press **Esc**. Quiet Shore returns to 18:00. Repeat the drag and release the mouse. Turn on **Показать модели** (Show models). Add a discussion to the first screening of After the Rain and see which object's `discussion` field changes.

The **+** button appends a screening. Arrow buttons move films and screenings. They call the same list methods as the drag programs.

## Let the receiving parent decide

Open [programs.js](../../../examples/dnd-conversion/programs.js). `CardDrag` picks up either kind of card. The receiving parent chooses what to do. Yoomount passes in the original component `item`, both parents `from` and `to`, roles and indices.

| Route | What the zone accepts | Result |
| --- | --- | --- |
| Catalog → catalog | `FilmCard` in `films` | The same card at a different position |
| Catalog → schedule | A catalog `FilmCard` at any index from zero through the number of shows | A new `Screening` in `shows` |
| Schedule → schedule | `Screening` in `shows` | The same screening with its discussion option |
| Schedule → catalog | The catalog accepts only `FilmCard` | The screening stays put. Two fields cannot reconstruct the original card |

First the engine compares `item.getName()` with `getAcceptable()`. The schedule accepts both `FilmCard` and `Screening`. These are **incoming** types. The list itself contains only screenings.

Then `dropCondition` checks the specific position. For an incoming film, verify the source role, position, membership in the catalog and insertion index. When sorting, skip a no-op move. This check can run repeatedly as the pointer moves. Create nothing here.

On release, after a final check, `ScheduleDrop` chooses the operation.

```js
drop(item, from, oldIndex, oldRole, to, newIndex, newRole) {
    if (from === to) return to.move(item, newIndex);
    return to.schedule(item, newIndex);
}
```

Each parent in this example has one child role. With several zones in one container, check `oldRole` and `newRole` too. For sorting, `newIndex` already excludes the dragged card. Pass it directly to `moveChildToRoleIndex` even when moving down.

## Choose the data to carry across

`Schedule.schedule` in [components.js](../../../examples/dnd-conversion/components.js) takes the card and index, constructs the screening and inserts it into `shows`.

```js
const {title, minutes} = film.getModel();
const show = new Screening({title, minutes});
if (this.insertChild(show, "shows", index) !== show) {
    show.getUI().uninstallUI(show);
    return false;
}
```

The card's `getModel()` returns a plain object here. The parent picks just two fields. If a trailer URL appears later it stays in the catalog. The `Screening` constructor supplies its own initial value.

```js
this.model = {title, minutes, discussion: false};
```

Here you copy a string and a number. For a list of guests, decide whether the screening can edit the source array. Use `[...names]` for an independent list of strings. For an array of objects, select and copy each guest's fields too.

Two screenings of one film have distinct instances, IDs and models. Start times come from the positions and durations of earlier screenings. Reordering changes the times while the discussion travels with its own screening. For views that should reflect every edit together, see [one shared model](shared-model.md).

## Decide what happens to the original

By default `Schedule.schedule` inserts the screening first, then calls `catalog.removeComponent(film)`. If removal fails it removes the new screening and returns `false`. The example calls `uninstallUI` for a permanently discarded component.

With `keepFilm` enabled the card stays a child of the catalog. The engine temporarily detaches its node during a drag. After insertion `schedule` calls `transform` on both lists. [ListUI](../../../examples/dnd-conversion/views.js) compares DOM order with `getChildrenInRole` and calls `item.mountToDom(role, index)` for each misplaced node. This restores the original card in the catalog and puts the new screening in the chosen position.

`drop` returns `true` synchronously on success. If the user cancels before insertion, the engine restores the source node. Never remove the film in `dragend`. It also runs on cancellation.

## Preview the new schedule

The [list template](../../../examples/dnd-conversion/views.js) uses three attributes with the same value.

```html
<div class="track shows" data-ym-role="shows"
     data-dnd-dropzone="shows" data-dnd-role="shows"></div>
```

`data-ym-role` identifies the child target in the template. `data-dnd-dropzone` selects the drop program. `data-dnd-role` chooses the role used to count positions. See [the slide strip](custom-dnd.md) for the wiring.

1. `CardDrag.createGhost` prepares one temporary clone. In the catalog you see a poster. In the schedule [CSS](../../../examples/dnd-conversion/festival.css) styles that same clone as a ticket.
2. `ScheduleDrop.insertGhost` passes `htmlIndex` to its base method for DOM placement. For the time calculation it passes the **model index** `newIndex` to `showTimes`.
3. `showTimes` builds a temporary array, excludes the dragged screening when sorting and inserts the candidate. Both film and screening have `duration()` so it can recalculate times without constructing a `Screening`.
4. `removeGhostFeedback` restores the times from the actual list. Drop the card back into the catalog and only the film order changes.

For your own component, decide which types each zone can receive and which fields the new component needs. The first decision shapes `getAcceptable` and `dropCondition`. The second shapes the constructor the receiving parent calls.

[DnD methods](../reference/dnd.md) · [Example files](../../../examples/dnd-conversion/README.en.md) · [Child placement](theme-layout.md)
