// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";
import ComponentUI from "../../src/components/ui/ComponentUI.js";

describe("Component template contract", () => {

    it("stores a single component template override", () => {
        let component = new Component();

        expect(component.getTemplate()).toBe(null);

        component.setTemplate("<div class=\"root-template\"></div>");

        expect(component.getTemplate()).toBe("<div class=\"root-template\"></div>");
    });

    it("lets ComponentUI prefer component template overrides over fallback templates", () => {
        let ui = new ComponentUI();
        let component = {
            template: "<div class=\"component-root\"></div>",
            getId() {
                return "component-1";
            }
        };

        let html = ui.createHtmlFromTemplate(component, "<div class=\"fallback-root\"></div>");

        expect(component.html.get().classList.contains("component-root")).toBe(true);
        expect(component.html.attr("id")).toBe("component-1");
        expect(ui.getTemplate(component)).toBe("<div class=\"component-root\"></div>");
        expect(html).toBe(component.html);
    });

});
