// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import * as bootstrapApi from "../../src/public/bootstrap.js";
import * as componentsApi from "../../src/public/components.js";
import * as themeApi from "../../src/public/theme.js";
import {CUSTOM_SLOT_TEMPLATE_DESCRIPTOR} from "../support/customThemeDescriptors.js";

describe("public theme API", () => {

    it("collects template replacement helpers under a dedicated namespace", () => {
        expect(typeof themeApi.ThemeManager).toBe("function");
        expect(typeof themeApi.createRoleTemplate).toBe("function");
        expect(typeof themeApi.createDataRoleTemplate).toBe("function");
        expect(themeApi.applyRuntimeThemeConfig).toBe(bootstrapApi.applyRuntimeThemeConfig);
        expect(themeApi.diagnoseRuntimeThemeConfig).toBe(bootstrapApi.diagnoseRuntimeThemeConfig);
        expect(themeApi.normalizeRuntimeThemeConfig).toBe(bootstrapApi.normalizeRuntimeThemeConfig);
        expect(themeApi.normalizeRuntimeThemeTemplateDescriptor)
            .toBe(bootstrapApi.normalizeRuntimeThemeTemplateDescriptor);

        expect(componentsApi.ThemeManager).toBeUndefined();
        expect(componentsApi.createRoleTemplate).toBeUndefined();
        expect(componentsApi.createDataRoleTemplate).toBeUndefined();
        expect(componentsApi.getTemplateRoleSelector).toBeUndefined();
        expect(themeApi.getRuntimeThemePackNames()).toContain("studio");
        expect(themeApi.resolveRuntimeThemePackTemplateDescriptors("studio"))
            .toBe(themeApi.STUDIO_THEME_TEMPLATE_DESCRIPTORS);
        expect(themeApi.STUDIO_THEME_STYLE_HREF).toBe("/src/themes/studio/style.css");
    });

    it("creates role templates from data-ym-role markers for simple author templates", () => {
        let template = themeApi.createDataRoleTemplate({
            html: [
                '<section data-ym-role="panel-root">',
                '  <button data-ym-role="panel-action"></button>',
                '</section>'
            ].join(""),
            roles: {
                root: "panel-root",
                action: "panel-action"
            },
            defaultRole: "root",
            requiredRoles: ["action"]
        });

        expect(template.html).toContain('data-ym-role="panel-root"');
        expect(template.roles).toEqual({
            root: '[data-ym-role="panel-root"]',
            action: '[data-ym-role="panel-action"]'
        });
        expect(template.defaultRole).toBe("root");
        expect(template.requiredRoles).toEqual(["panel-action"]);
        expect(Object.isFrozen(template.roles)).toBe(true);
        expect(Object.isFrozen(template.requiredRoles)).toBe(true);
    });

    it("supports initialization-time component template replacement", () => {
        let themeManager = themeApi.ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            let slotTemplate = themeApi.createRoleTemplate(CUSTOM_SLOT_TEMPLATE_DESCRIPTOR);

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

    it("applies runtime theme config through the public theme API", () => {
        let themeManager = themeApi.ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            themeManager.setTheme(null);

            expect(themeApi.applyRuntimeThemeConfig({
                theme: {
                    templates: {
                        Slot: CUSTOM_SLOT_TEMPLATE_DESCRIPTOR
                    }
                }
            })).toBe(true);

            let slot = new componentsApi.Slot();
            expect(slot.getHtml().get().classList.contains("custom-slot")).toBe(true);
            expect(themeManager.getTemplate("Slot").html).toContain("custom-slot");
            expect(themeApi.applyRuntimeThemeConfig({})).toBe(false);
            expect(themeManager.getTemplate("Slot").html).toContain("custom-slot");

            expect(themeApi.applyRuntimeThemeConfig({
                theme: {
                    templates: {}
                }
            })).toBe(true);
            expect(themeManager.getTemplate("Slot")).toBe(null);
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

    it("normalizes config template descriptors through the public theme API", () => {
        let config = themeApi.normalizeRuntimeThemeConfig({
            theme: {
                templatePack: "studio",
                templates: {
                    Slot: CUSTOM_SLOT_TEMPLATE_DESCRIPTOR
                }
            }
        });

        expect(config.declared).toBe(true);
        expect(config.templates.Slot.html).toContain("custom-slot");
        expect(config.templates.Frame.html).toContain('data-ym-role="frame-root"');
        expect(themeApi.diagnoseRuntimeThemeConfig({
            theme: {
                templates: {
                    Slot: CUSTOM_SLOT_TEMPLATE_DESCRIPTOR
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
