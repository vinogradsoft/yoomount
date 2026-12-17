import {SlideDrag, SlideDrop} from "./programs.js";

const {HorizontalDndItem, HorizontalDndStrip} = Yoomount.components;
const {ComponentFactory, PlatformBootstrap} = Yoomount.bootstrap;

const stripTemplate = Yoomount.theme.createDataRoleTemplate({
    html: `<section class="slides" data-ym-role="horizontal-dnd-strip-root">
        <div class="track" data-ym-role="horizontal-dnd-strip-items"
             data-dnd-dropzone="items" data-dnd-role="items"></div>
    </section>`,
    roles: {items: "horizontal-dnd-strip-items"},
    defaultRole: "items"
});

const slideTemplate = Yoomount.theme.createDataRoleTemplate({
    html: `<article class="slide" data-ym-role="horizontal-dnd-item-root" data-dnd-draggable>
        <div class="picture" data-dnd-draghandle="picture">
            <span data-ym-role="horizontal-dnd-item-label"></span>
        </div>
        <div class="controls" data-dnd-no-drag>
            <button data-shift="-1">←</button><button data-shift="1">→</button>
        </div>
    </article>`,
    roles: {label: "horizontal-dnd-item-label"},
    defaultRole: "label"
});

class Slide extends HorizontalDndItem {
    constructor({id, label}) {
        super({label});
        this.name = "Slide";
        this.setId(id);
        this.setRoleTemplate(slideTemplate);
        this.setDraggableProgram(new SlideDrag());
        const root = this.getHtml().get();
        root.dataset.slide = id;
        for (const button of root.querySelectorAll("button")) {
            const shift = Number(button.dataset.shift);
            button.setAttribute("aria-label", label + (shift < 0 ? " влево" : " вправо"));
            button.onclick = () => {
                const strip = this.getParent();
                strip.moveSlide(this, strip.getItemIndexById(id) + shift);
            };
        }
    }
}

class SlideStrip extends HorizontalDndStrip {
    constructor() {
        super();
        this.name = "SlideStrip";
        this.setRoleTemplate(stripTemplate);
        this.setDropZoneProgram("items", new SlideDrop());
    }

    replaceItemsFromState(items) {
        this.clearItems();
        for (const item of items) this.add(new Slide(item));
        this.showOrder();
        return true;
    }

    canMove(slide, index) {
        return slide.getParent() === this && slide.getId() !== "cover" &&
            Number.isInteger(index) && index > 0 && index < this.getItems().length;
    }

    moveSlide(slide, index) {
        if (!this.canMove(slide, index)) return false;
        if (!this.moveItemToIndex(slide.getId(), index)) return false;
        this.showOrder();
        return true;
    }

    showOrder() {
        const slides = this.getItems();
        document.querySelector("#order").textContent = slides.map(s => s.getLabel()).join(" → ");
        slides.forEach((slide, index) => {
            for (const button of slide.getHtml().get().querySelectorAll("button")) {
                button.disabled = !this.canMove(slide, index + Number(button.dataset.shift));
            }
        });
    }

    report(method, text) {
        const list = document.querySelector("#history");
        if (method === "createGhost") list.replaceChildren();
        if (list.lastElementChild?.textContent === method + " " + text) return;
        const entry = document.createElement("li");
        const code = document.createElement("code");
        code.textContent = method;
        entry.append(code, " " + text);
        list.append(entry);
        if (list.children.length > 6) list.firstElementChild.remove();
    }
}

const bootstrap = new PlatformBootstrap({componentFactory: new ComponentFactory({SlideStrip})});
await bootstrap.start({
    layout: {children: [{
        component: "SlideStrip", role: "center",
        state: {items: [
            {id: "cover", label: "Обложка"},
            {id: "moon", label: "Луна"},
            {id: "mars", label: "Марс"},
            {id: "saturn", label: "Сатурн"}
        ]}
    }]}
});
