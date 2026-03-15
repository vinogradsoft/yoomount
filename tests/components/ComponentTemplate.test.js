// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import Component from "../../src/components/Component.js";
import ComponentUI from "../../src/components/ui/ComponentUI.js";

describe("Component template contract", () => {

    it("stores root and named template variants on the component owner", () => {
        let component = new Component();

        expect(component.getTemplate()).toBe(null);
        expect(component.getTemplate("dnd-preview")).toBe(null);

        component.setTemplate("<div class=\"root-template\"></div>");
        component.setTemplate("<div class=\"preview-template\"></div>", "dnd-preview");

        expect(component.getTemplate()).toBe("<div class=\"root-template\"></div>");
        expect(component.getTemplate("dnd-preview")).toBe("<div class=\"preview-template\"></div>");
    });

    it("lets ComponentUI prefer component template overrides over fallback templates", () => {
        let ui = new ComponentUI();
        let component = {
            template: "<div class=\"component-root\"></div>",
            templateVariants: {
                "dnd-preview": "<div class=\"component-preview\"></div>"
            },
            getId() {
                return "component-1";
            }
        };

        let html = ui.createHtmlFromTemplate(component, "<div class=\"fallback-root\"></div>");

        expect(component.html.get().classList.contains("component-root")).toBe(true);
        expect(component.html.attr("id")).toBe("component-1");
        expect(ui.getTemplate(component, {
            variant: "dnd-preview",
            fallback: "<div class=\"fallback-preview\"></div>"
        })).toBe("<div class=\"component-preview\"></div>");
        expect(html).toBe(component.html);
    });

});
