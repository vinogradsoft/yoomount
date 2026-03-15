import {describe, expect, it, vi} from "vitest";
import Component from "../../src/components/Component.js";
import Container from "../../src/components/Container.js";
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

    it("propagates runtime services to already attached children", () => {
        let parent = new TestContainer();
        let child = new TestContainer();
        let bus = {id: "bus-a"};
        let dndRuntime = {
            registerSource() {
            },
            registerTarget() {
            },
            addStateListener() {
            }
        };

        parent.add(child);
        parent.setBus(bus);
        parent.setDnDRuntime(dndRuntime);

        expect(child.getBus()).toBe(bus);
        expect(child.getDnDRuntime()).toBe(dndRuntime);
    });

    it("refreshes attached DnD bindings for already inserted components", () => {
        let detachDnD = vi.fn();
        let attachDnD = vi.fn();
        let component = new TestComponent();

        component.setUI({
            ...createContainerUiStub(),
            detachDnD,
            attachDnD
        });
        component.setDocumentInserted(true);

        expect(component.refreshDnDBindings()).toBe(true);
        expect(detachDnD).toHaveBeenCalledWith(component);
        expect(attachDnD).toHaveBeenCalledWith(component);
    });

});
