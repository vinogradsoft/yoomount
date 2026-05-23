// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import PopUpMenu from "../../src/components/PopUpMenu.js";
import MenuItem from "../../src/components/MenuItem.js";

describe("PopUpMenu", () => {

    it("resolves menu items by label without walking into unrelated child component types", () => {
        let popupMenu = new PopUpMenu();
        let unrelated = new PopUpMenu();
        let target = new MenuItem();
        target.setLabel("Open");

        popupMenu.add(unrelated);
        popupMenu.add(target);

        expect(popupMenu.getComponentOf).toBeUndefined();
        expect(popupMenu.getMenuItemByLabel("Open")).toBe(target);
        expect(() => popupMenu.getMenuItemByLabel("Missing")).not.toThrow();
        expect(popupMenu.getMenuItemByLabel("Missing")).toBe(null);
    });

    it("exposes menu items as a snapshot of direct menu item children", () => {
        let popupMenu = new PopUpMenu();
        let unrelated = new PopUpMenu();
        let first = new MenuItem();
        let second = new MenuItem();

        popupMenu.add(first);
        popupMenu.add(unrelated);
        popupMenu.add(second);

        let menuItems = popupMenu.getMenuItems();
        menuItems.splice(0, 1);

        expect(popupMenu.hasMenuItems()).toBe(true);
        expect(popupMenu.getMenuItems()).toEqual([first, second]);
    });

    it("resolves menu items by id without matching unrelated children", () => {
        let popupMenu = new PopUpMenu();
        let unrelated = new PopUpMenu();
        let item = new MenuItem();

        unrelated.setId("same-id");
        item.setId("same-id");
        popupMenu.add(unrelated);
        popupMenu.add(item);

        expect(popupMenu.getMenuItemById("same-id")).toBe(item);
    });

    it("registers only menu item children with its menu manager", () => {
        let popupMenu = new PopUpMenu();
        let unrelated = new PopUpMenu();
        let item = new MenuItem();
        let added = [];
        let removed = [];
        let firstManager = {
            addMenuItem(menuItem) {
                added.push(menuItem);
            },
            removeMenuItem(menuItem) {
                removed.push(menuItem);
            }
        };
        let secondManager = {
            addMenuItem() {
            },
            removeMenuItem() {
            }
        };

        popupMenu.add(unrelated);
        popupMenu.add(item);

        popupMenu.setMenuManager(firstManager);
        popupMenu.setMenuManager(secondManager);

        expect(added).toEqual([item]);
        expect(removed).toEqual([item]);
    });

});
