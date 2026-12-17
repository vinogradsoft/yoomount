// @vitest-environment jsdom

import {afterEach, describe, expect, it} from "vitest";
import MenuItem from "../../src/components/MenuItem.js";
import TopBar from "../../src/components/TopBar.js";
import {createRoleTemplate} from "../../src/components/ui/RoleTemplate.js";

let mounted = [];
afterEach(() => {
    for (let component of mounted.reverse()) component.removeFromDocument();
    mounted = [];
    document.body.innerHTML = "";
});

function mount(component) {
    document.body.append(component.getHtml().get());
    component.insertToDocument();
    mounted.push(component);
}

function createChild() {
    let child = new TopBar();
    child.setRoleTemplate(createRoleTemplate({
        html: '<div data-ym-role="top-bar-root"><input value="initial"></div>',
        requiredRoles: ["top-bar-root"]
    }));
    return child;
}

describe("MenuItem child composition", () => {
    it.each([
        ["label", "menu-item-title", false], ["icon", "menu-item-icon", false], ["info", "menu-item-info", false],
        ["label", "menu-item-title", true], ["icon", "menu-item-icon", true], ["info", "menu-item-info", true]
    ])("preserves %s children in %s (mounted first: %s)", (role, marker, mountedFirst) => {
        let item = new MenuItem();
        item.setLabel("Fallback label");
        item.setIcon('<svg data-fallback="icon"></svg>');
        item.setLabelInfo("Fallback info");
        if (mountedFirst) mount(item);
        let first = createChild(), second = createChild();
        let firstRoot = first.getHtml().get(), secondRoot = second.getHtml().get();
        firstRoot.querySelector("input").value = "edited";

        item.addTo(role, first);
        item.addTo(role, second);
        if (!mountedFirst) mount(item);

        let slot = item.getHtml().get().querySelector('[data-ym-role="' + marker + '"]');
        expect(Array.from(slot.children)).toEqual([firstRoot, secondRoot]);
        expect(slot.textContent).toBe("");
        expect(first.getHtml().get()).toBe(firstRoot);
        expect(firstRoot.querySelector("input").value).toBe("edited");
        for (let child of [first, second]) {
            expect(child.getParent()).toBe(item);
            expect(child.isDocumentInserted()).toBe(true);
            expect(child.isUiAvailable()).toBe(true);
        }

        item.setRoleTemplate(createRoleTemplate({...item.getUI().getBuiltinRoleTemplate()}));
        let rebuiltSlot = item.getHtml().get().querySelector('[data-ym-role="' + marker + '"]');
        expect(Array.from(rebuiltSlot.children)).toEqual([firstRoot, secondRoot]);
        expect(firstRoot.querySelector("input").value).toBe("edited");
    });
});
