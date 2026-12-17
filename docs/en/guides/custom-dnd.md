# Make a custom component draggable

Build a slide strip for a presentation. Slides can move around but the cover must stay first. That takes two rules. The cover cannot be picked up. Other slides can be picked up but cannot be dropped before it.

| Class in `Yoomount.components` | Responsibility | Where to install it |
| --- | --- | --- |
| `DraggableProgram` | Decide whether an item can move, create its preview and handle the end of a drag | On each slide with `setDraggableProgram` |
| `DropZoneProgram` | Accept certain items, preview a position and apply a drop | On the strip with `setDropZoneProgram` |

The strip owns the order. Both a button and a drop can call the same method to change it.

## Watch the preview

Open [Slide order](../../../examples/custom-dnd/README.en.md). Drag **Луна** (Moon) to the right edge of **Марс** (Mars) and hold it there.

![The ghost shows Moon after Mars, while the model still lists Moon before Mars](../../assets/slide-preview.png)

Moon is third in the strip but still second in the model order below it. The translucent copy is the **ghost**. It shows where the slide will end up if you release it now. Press **Esc**. The ghost disappears and the original slide returns. The array and saved document never needed restoring.

Try again and release over the strip. The log shows `drop` and the model order changes. Now drag a slide to the left edge of the cover. A red border shows that the position is off limits.

## 1. Decide what users can pick up

Start with a [page loading Yoomount JS and CSS](../../../README.md). Replace its startup code with the next four JavaScript blocks in a single `<script type="module">`. The simplified strip uses the built-in templates of `HorizontalDndItem` and `HorizontalDndStrip`. The entire slide works as a handle here.

```js
const {DraggableProgram, DropZoneProgram, HorizontalDndItem, HorizontalDndStrip} = Yoomount.components;

class SlideDrag extends DraggableProgram {
    constructor() {
        super("slide-card");
    }

    dragCondition(root, slide) {
        return slide.getId() !== "cover";
    }

    createGhost(slide) {
        const ghost = super.createGhost(slide);
        ghost.draggable.removeAttribute("id");
        ghost.draggable.inert = true;
        ghost.draggable.style.outline = "2px dashed currentColor";
        return ghost;
    }
}

class Slide extends HorizontalDndItem {
    constructor({id, label}) {
        super({label});
        this.name = "Slide";
        this.setId(id);
        this.setDraggableProgram(new SlideDrag());
    }
}
```

`dragCondition` receives the root element and slide. Return `false` to stop a drag before a ghost appears. Here it protects the cover. In an image editor it could protect a locked layer.

`super.createGhost(slide)` creates one clone and returns an object whose `draggable` and `default` properties both refer to it. Remove the duplicate ID and disable interaction with its contents. The engine moves the same clone between candidate positions.

## 2. Decide where it can land

```js
class SlideDrop extends DropZoneProgram {
    constructor() {
        super(0.35, "horizontal");
    }

    getAcceptable() {
        return ["Slide"];
    }

    dropCondition(slide, from, oldIndex, oldRole, to, newIndex, newRole) {
        return from === to && oldRole === "items" && newRole === "items" &&
            oldIndex !== newIndex && to.canMove(slide, newIndex);
    }

    insertGhost(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex) {
        super.insertGhost(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost, htmlIndex);
        ghost.dropzoneElement.dataset.preview = String(newIndex);
    }

    removeGhostFeedback(slide, from, oldIndex, oldRole, to, newIndex, newRole, ghost) {
        delete ghost.dropzoneElement.dataset.preview;
    }

    drop(slide, from, oldIndex, oldRole, to, newIndex, newRole) {
        return to.moveSlide(slide, newIndex);
    }
}
```

Keep three names straight.

- **`getAcceptable()` checks component types against `slide.getName()`.** Here the only allowed type is `"Slide"`.
- `super("slide-card")` in the drag program names the browser `DataTransfer` entry.
- `"items"` is the role of children inside the strip.

The drop program constructor uses `horizontal` for the sorting axis. The threshold `0.35` affects how far into a neighbor the pointer must go to shift the preview. Use `"vertical"` and stack the items for a vertical list.

The engine calls `dropCondition` as the pointer moves and once more before insertion. `from === to` keeps the move inside the current strip. Only check the conditions here.

For visual feedback, call the base `insertGhost` and add `data-preview` to the zone. Remove that attribute in `removeGhostFeedback`. The engine removes the ghost itself. These methods leave the model order intact.

## 3. Make the strip responsible for the order

```js
class SlideStrip extends HorizontalDndStrip {
    constructor() {
        super();
        this.name = "SlideStrip";
        this.setDropZoneProgram("items", new SlideDrop());
    }

    replaceItemsFromState(items) {
        this.clearItems();
        for (const item of items) this.add(new Slide(item));
        return true;
    }

    canMove(slide, index) {
        return slide.getParent() === this && slide.getId() !== "cover" &&
            Number.isInteger(index) && index > 0 && index < this.getItems().length;
    }

    moveSlide(slide, index) {
        return this.canMove(slide, index) && this.moveItemToIndex(slide.getId(), index);
    }
}
```

`replaceItemsFromState` creates `Slide` instances when reading `state.items`. The built-in strip would otherwise create ordinary `HorizontalDndItem` objects, which this zone would reject.

**The insertion index already excludes the dragged item.** In Cover, Moon, Mars, Saturn, Moon starts at index 1. During the drag, the remaining order is Cover, Mars, Saturn. To insert after Mars the engine passes `newIndex = 2`. Pass it straight to `moveItemToIndex`. Subtracting one would put Moon back where it started.

The strip updates the page to match the order. Moving just the DOM nodes would leave the old order in saved configuration. Return `true` from `drop` only on success. A `false` return cannot roll back model changes your code already made.

## 4. Register and test the strip

```js
const {ComponentFactory, PlatformBootstrap} = Yoomount.bootstrap;
const bootstrap = new PlatformBootstrap({componentFactory: new ComponentFactory({SlideStrip})});
const {frame} = await bootstrap.start({
    layout: {children: [{
        component: "SlideStrip", role: "center",
        state: {items: [
            {id: "cover", label: "Cover"},
            {id: "moon", label: "Moon"},
            {id: "mars", label: "Mars"},
            {id: "saturn", label: "Saturn"}
        ]}
    }]}
});
const [strip] = frame.getChildComponents();
```

Move Moon to the right and back. Try to pick up the cover and to drop Saturn before it. Inspect the order with `strip.getItems().map(slide => slide.getId())` or `strip.toConfig().state.items`.

## Add a handle and buttons

In the [full example](../../../examples/custom-dnd/main.js), drag the picture or use the arrow buttons for the same move. Here are the key parts of the templates.

```html
<article data-ym-role="horizontal-dnd-item-root" data-dnd-draggable>
    <div data-dnd-draghandle="picture">
        <span data-ym-role="horizontal-dnd-item-label"></span>
    </div>
    <div data-dnd-no-drag>
        <button>←</button><button>→</button>
    </div>
</article>
```

Mark the slide root with `data-dnd-draggable`. When handles exist, a drag starts on a `data-dnd-draghandle`. Give each handle a non-empty name. Keep controls outside the handle and mark interactive areas with `data-dnd-no-drag`.

```html
<section data-ym-role="horizontal-dnd-strip-root">
    <div data-ym-role="horizontal-dnd-strip-items"
         data-dnd-dropzone="items" data-dnd-role="items"></div>
</section>
```

Mark the element containing the children. `data-dnd-dropzone` must match the first argument to `setDropZoneProgram`. `data-dnd-role` must match the child role. Both are `items` here. The template's `data-ym-role` helps the UI find the node.

## Show allowed and rejected positions

`data-preview` contains the candidate index while a drop is allowed. Before the cover, the base `insertProhibitedFeedback` sets `data-ym-dnd-state="rejected"`. `removeProhibitedFeedback` clears it when the position changes.

```css
[data-dnd-dropzone][data-preview] { box-shadow: inset 0 0 0 2px #42c19a }
[data-dnd-dropzone][data-ym-dnd-state="rejected"] { box-shadow: inset 0 0 0 2px #e96a53 }
```

The last valid preview may still be visible above a rejected position. Put the rejection rule last so it takes precedence. To explain the reason, override `insertProhibitedFeedback` as in [programs.js](../../../examples/custom-dnd/programs.js). Call `super` to keep the standard markers.

Cleanup can run more than once. Deleting a missing attribute is safe. `dragend` runs on success and cancellation. Save to the server only after a successful model change.

## Adapt this pattern to your own components

If you have a card and a list based on `Container`, keep your own classes and markup.

1. Mark the card root and list target. Match `data-dnd-role` to the role used in `getChildrenInRole`.
2. Install the programs after setting up the templates and before adding the components to the frame. The built-in strip UI installs its own programs while creating its markup.
3. Return your component name from `getAcceptable`. Replace `"items"` with your card role and put list rules in `canMove`.
4. In `drop` call the list method that updates order and rendering. Test a successful drop, a rejection and cancellation mid-drag.

Across containers you can [move the same component](../../../src/dnd/HorizontalDndStripDropZone.js) or [create a different component from its data](dnd-conversion.md).

[DnD method reference](../reference/dnd.md) · [Files from disk](drag-and-drop.md)
