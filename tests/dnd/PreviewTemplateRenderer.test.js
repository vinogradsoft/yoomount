// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import {renderPreviewTemplateHtml} from "../../src/dnd/PreviewTemplateRenderer.js";
import ComponentUI from "../../src/components/ui/ComponentUI.js";

describe("PreviewTemplateRenderer", () => {

    it("renders preview html from a component template override", () => {
        let ui = new ComponentUI();
        ui.template = [
            '<div class="tab-preview">',
            '  <span data-ym-role="tab-icon"></span>',
            '  <span data-ym-role="tab-title"></span>',
            '</div>'
        ].join("");
        let component = {
            template: [
                '<div class="tab-preview custom">',
                '  <span data-ym-role="tab-icon"></span>',
                '  <span data-ym-role="tab-title"></span>',
                '</div>'
            ].join("")
        };

        let html = renderPreviewTemplateHtml({
            component,
            ui,
            decorate: (element) => {
                element.querySelector('[data-ym-role="tab-icon"]').textContent = "+";
                element.querySelector('[data-ym-role="tab-title"]').textContent = "Alpha";
            }
        });

        expect(html).toContain("custom");
        expect(html).toContain("Alpha");
    });

});
