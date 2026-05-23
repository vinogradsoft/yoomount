// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import IconButton from "../../src/components/IconButton.js";
import MenuItem from "../../src/components/MenuItem.js";

describe("Tool content contracts", () => {

    it("reports menu item custom content without exposing generic child counts", () => {
        let item = new MenuItem();
        let content = new MenuItem();

        expect(item.hasCustomContent()).toBe(false);
        expect(item.getComponentCount).toBeUndefined();

        item.addTo("label", content);

        expect(item.hasCustomContent()).toBe(true);
    });

    it("reports icon button custom content without exposing generic child counts", () => {
        let button = new IconButton();
        let content = new MenuItem();

        expect(button.hasCustomContent()).toBe(false);
        expect(button.getComponentCount).toBeUndefined();

        button.add(content);

        expect(button.hasCustomContent()).toBe(true);
    });

});
