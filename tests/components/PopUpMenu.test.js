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

        expect(popupMenu.getComponentOf("Open")).toBe(target);
        expect(() => popupMenu.getComponentOf("Missing")).not.toThrow();
        expect(popupMenu.getComponentOf("Missing")).toBe(null);
    });

});
