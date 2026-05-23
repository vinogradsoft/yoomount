import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";
import Container from "../../src/components/Container.js";
import {createContainerUiStub} from "../support/componentUiStubs.js";

class TestContainer extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

}

class OtherTestContainer extends Container {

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

function createSlottedUiStub() {
    let stub = createContainerUiStub();
    stub.resolveRole = function(component, role) {
        if (typeof role === 'string' && role.length > 0) {
            return role;
        }
        return 'main';
    };
    stub.getDefaultRole = function() {
        return 'main';
    };
    stub.getRoleSelector = function(component, role) {
        if (role === 'main') return '.main';
        if (role === 'secondary') return '.secondary';
        return null;
    };
    return stub;
}

class SlottedTestContainer extends Container {

    constructor() {
        super();
        this.setUI(createSlottedUiStub());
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

    it("inserts children by role-relative index through the canonical insertChild flow", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();
        let inserted = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        parent.insertChild(inserted, "main", 1);

        expect(parent.getChildrenInRole("main")).toEqual([mainA, inserted, mainB]);
        expect(parent.getComponentAt(0)).toBe(mainA);
        expect(parent.getComponentAt(1)).toBe(secondary);
        expect(parent.getComponentAt(2)).toBe(inserted);
        expect(parent.getComponentAt(3)).toBe(mainB);
        expect(inserted.getRole()).toBe("main");
    });

    it("reports role-relative child index independently of other role contents", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);

        expect(parent.getChildIndexInRole(mainA, "main")).toBe(0);
        expect(parent.getChildIndexInRole(mainB, "main")).toBe(1);
        expect(parent.getChildIndexInRole(secondary, "secondary")).toBe(0);
        expect(parent.getChildIndexInRole(mainB, "secondary")).toBe(-1);
    });

    it("exposes child query snapshots without leaking the backing child storage", () => {
        let parent = new TestContainer();
        let first = new TestContainer();
        let second = new OtherTestContainer();

        parent.add(first);
        parent.add(second);

        let snapshot = parent.getChildComponents();
        snapshot.splice(0, 1);

        expect(parent.getComponentCount()).toBe(2);
        expect(parent.getComponents).toBeUndefined();
        expect(parent.getIndexOf).toBeUndefined();
        expect(parent.getComponent).toBeUndefined();
        expect(parent.getChildComponents()).toEqual([first, second]);
        expect(parent.getChildrenByType(TestContainer)).toEqual([first]);
        expect(parent.getChildrenByType(OtherTestContainer)).toEqual([second]);
        expect(parent.getChildrenByType(null)).toEqual([]);
    });

    it("moves an existing child by role-relative index without moving other roles", () => {
        let parent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let mainB = new TestContainer();
        let mainC = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);
        parent.addTo("main", mainB);
        parent.addTo("main", mainC);

        expect(parent.moveChildToRoleIndex(mainA, "main", 2)).toBe(true);

        expect(parent.getChildrenInRole("main")).toEqual([mainB, mainC, mainA]);
        expect(parent.getComponentAt(0)).toBe(mainB);
        expect(parent.getComponentAt(1)).toBe(secondary);
        expect(parent.getComponentAt(2)).toBe(mainC);
        expect(parent.getComponentAt(3)).toBe(mainA);
    });

    it("rejects invalid role-relative child moves", () => {
        let parent = new SlottedTestContainer();
        let otherParent = new SlottedTestContainer();
        let mainA = new TestContainer();
        let secondary = new TestContainer();
        let detached = new TestContainer();

        parent.addTo("main", mainA);
        parent.addTo("secondary", secondary);

        expect(parent.moveChildToRoleIndex(detached, "main", 0)).toBe(false);
        expect(otherParent.moveChildToRoleIndex(mainA, "main", 0)).toBe(false);
        expect(parent.moveChildToRoleIndex(mainA, "secondary", 0)).toBe(false);
        expect(parent.moveChildToRoleIndex(mainA, "main", -1)).toBe(false);
        expect(parent.moveChildToRoleIndex(mainA, "main", 1)).toBe(false);
        expect(parent.getChildrenInRole("main")).toEqual([mainA]);
        expect(parent.getChildrenInRole("secondary")).toEqual([secondary]);
    });

    it("falls back to role-relative insert ordering when roles differ", () => {
        let parent = new SlottedTestContainer();
        let first = new TestContainer();
        let second = new TestContainer();
        let inserted = new TestContainer();

        parent.add(first);
        parent.add(second);

        expect(first.getRole()).toBe("main");
        expect(second.getRole()).toBe("main");

        parent.insertChild(inserted, "main", 1);

        expect(parent.getComponentAt(0)).toBe(first);
        expect(parent.getComponentAt(1)).toBe(inserted);
        expect(parent.getComponentAt(2)).toBe(second);
        expect(inserted.getRole()).toBe("main");
    });

});
