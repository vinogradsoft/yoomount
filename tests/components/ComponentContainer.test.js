import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";
import Container from "../../src/components/Container.js";
import SlotSchema from "../../src/components/SlotSchema.js";
import {createContainerUiStub} from "../support/componentUiStubs.js";

class TestContainer extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

}

class TestComponent extends Component {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

    transform() {
    }

}

class SlottedTestContainer extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

    createSlotSchema() {
        return new SlotSchema({defaultSlotName: "main"})
            .register("main", ".main")
            .register("secondary", ".secondary");
    }

}

describe("Component and Container", () => {

    it("allows clearing menus with null without treating null as an installed menu instance", () => {
        let component = new TestComponent();
        let menu = new TestContainer();

        expect(() => component.setMenu(null)).not.toThrow();
        expect(component.getMenu()).toBe(null);

        component.setMenu(menu);
        expect(component.getMenu()).toBe(menu);

        expect(() => component.setMenu(null)).not.toThrow();
        expect(component.getMenu()).toBe(null);
    });

    it("returns false when removing a missing child id instead of throwing on non-empty containers", () => {
        let parent = new TestContainer();
        let child = new TestContainer();
        parent.add(child);

        expect(parent.getComponentCount()).toBe(1);
        expect(parent.removeComponentOf("missing-child-id")).toBe(false);
        expect(parent.getComponentCount()).toBe(1);
        expect(parent.getComponentAt(0)).toBe(child);
    });

    it("moves child ownership across containers through the canonical attach flow", () => {
        let firstParent = new TestContainer();
        let secondParent = new TestContainer();
        let child = new TestContainer();

        firstParent.add(child);
        expect(child.getParent()).toBe(firstParent);
        expect(firstParent.getComponentCount()).toBe(1);

        secondParent.add(child);

        expect(child.getParent()).toBe(secondParent);
        expect(firstParent.getComponentCount()).toBe(0);
        expect(secondParent.getComponentCount()).toBe(1);
        expect(secondParent.getComponentAt(0)).toBe(child);
    });

    it("propagates bus runtime services to already attached children", () => {
        let parent = new TestContainer();
        let child = new TestContainer();
        let bus = {id: "bus-a"};

        parent.add(child);
        parent.setBus(bus);

        expect(child.getBus()).toBe(bus);
    });

    it("inserts children by slot-relative index through the canonical insertChild flow", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();
        let inserted = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        parent.insertChild(inserted, "main", 1);

        expect(parent.getChildrenInSlot("main")).toEqual([mainA, inserted, mainB]);
        expect(parent.getComponentAt(0)).toBe(mainA);
        expect(parent.getComponentAt(1)).toBe(secondary);
        expect(parent.getComponentAt(2)).toBe(inserted);
        expect(parent.getComponentAt(3)).toBe(mainB);
        expect(inserted.getInsertSpaceName()).toBe("main");
    });

    it("reports slot-relative child index independently of other slot contents", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        expect(parent.getChildIndexInSlot(mainA, "main")).toBe(0);
        expect(parent.getChildIndexInSlot(mainB, "main")).toBe(1);
        expect(parent.getChildIndexInSlot(secondary, "secondary")).toBe(0);
        expect(parent.getChildIndexInSlot(mainB, "secondary")).toBe(-1);
    });

    it("falls back to selector-relative insert ordering when attached space names differ", () => {
        let parent = new TestContainer();
        let first = new TestContainer();
        let second = new TestContainer();
        let inserted = new TestContainer();

        parent.setSpaceSelector('[data-ym-role="panel-slots"]');
        parent.add(first);
        parent.add(second);

        expect(first.getInsertSpaceName()).toBe(null);
        expect(second.getInsertSpaceName()).toBe(null);

        parent.attachComponent(inserted, '[data-ym-role="panel-slots"]', 'panel-slots', 1);

        expect(parent.getComponentAt(0)).toBe(first);
        expect(parent.getComponentAt(1)).toBe(inserted);
        expect(parent.getComponentAt(2)).toBe(second);
        expect(inserted.getInsertSpaceName()).toBe("panel-slots");
    });

});
