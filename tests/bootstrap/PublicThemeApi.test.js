// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import * as bootstrapApi from "../../src/public/bootstrap.js";
import * as componentsApi from "../../src/public/components.js";
import * as themeApi from "../../src/public/theme.js";

const CUSTOM_SLOT_TEMPLATE = {
    html: '<article class="custom-slot" data-ym-role="slot-root" data-dnd-draggable>'
        + '<div data-ym-role="slot-icon"></div>'
        + '<header data-ym-role="slot-head"><strong data-ym-role="slot-title"></strong></header>'
        + '<main data-ym-role="slot-content"></main>'
        + '<button type="button" data-ym-role="slot-resize-handle"></button>'
        + '</article>',
    roles: {
        head: '[data-ym-role="slot-head"]',
        control: '[data-ym-role="slot-content"]'
    },
    defaultRole: "control",
    requiredRoles: [
        "slot-root",
        "slot-icon",
        "slot-head",
        "slot-title",
        "slot-content",
        "slot-resize-handle"
    ]
};

describe("public theme API", () => {

    it("collects template replacement helpers under a dedicated namespace", () => {
        expect(themeApi.ThemeManager).toBe(componentsApi.ThemeManager);
        expect(themeApi.createRoleTemplate).toBe(componentsApi.createRoleTemplate);
        expect(themeApi.diagnoseRuntimeThemeConfig).toBe(bootstrapApi.diagnoseRuntimeThemeConfig);
        expect(themeApi.normalizeRuntimeThemeConfig).toBe(bootstrapApi.normalizeRuntimeThemeConfig);
        expect(themeApi.normalizeRuntimeThemeTemplateDescriptor)
            .toBe(bootstrapApi.normalizeRuntimeThemeTemplateDescriptor);

        expect(themeApi.getRuntimeThemePackNames()).toContain("studio");
        expect(themeApi.resolveRuntimeThemePackTemplateDescriptors("studio"))
            .toBe(themeApi.STUDIO_THEME_TEMPLATE_DESCRIPTORS);
        expect(themeApi.STUDIO_THEME_STYLE_HREF).toBe("/src/themes/studio/style.css");
    });

    it("supports initialization-time component template replacement", () => {
        let themeManager = themeApi.ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            let slotTemplate = themeApi.createRoleTemplate(CUSTOM_SLOT_TEMPLATE);

            themeManager.setTheme(null);
            expect(themeManager.setTemplate("Slot", slotTemplate)).toBe(true);

            let slot = new componentsApi.Slot();
            let root = slot.getHtml().get();

            expect(root.classList.contains("custom-slot")).toBe(true);
            expect(root.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(slot.getUI().resolveRoleTarget(slot, "head"))
                .toBe(root.querySelector('[data-ym-role="slot-head"]'));
            expect(slot.getUI().resolveRoleTarget(slot, "control"))
                .toBe(root.querySelector('[data-ym-role="slot-content"]'));
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

    it("normalizes config template descriptors through the public theme API", () => {
        let config = themeApi.normalizeRuntimeThemeConfig({
            theme: {
                templatePack: "studio",
                templates: {
                    Slot: CUSTOM_SLOT_TEMPLATE
                }
            }
        });

        expect(config.declared).toBe(true);
        expect(config.templates.Slot.html).toContain("custom-slot");
        expect(config.templates.Frame.html).toContain('data-ym-role="frame-root"');
        expect(themeApi.diagnoseRuntimeThemeConfig({
            theme: {
                templates: {
                    Slot: CUSTOM_SLOT_TEMPLATE
                }
            }
        })).toMatchObject({
            healthy: true,
            summary: {
                templates: 1,
                errors: 0
            },
            issues: []
        });
    });

});
