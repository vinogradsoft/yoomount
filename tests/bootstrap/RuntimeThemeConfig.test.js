import {describe, expect, it} from "vitest";
import {
    diagnoseRuntimeThemeConfig,
    normalizeRuntimeThemeConfig,
    normalizeRuntimeThemeTemplateDescriptor
} from "../../src/bootstrap/RuntimeThemeConfig.js";

describe("RuntimeThemeConfig", () => {

    it("normalizes config theme templates into role templates", () => {
        let config = normalizeRuntimeThemeConfig({
            theme: {
                templates: {
                    Frame: {
                        html: '<main data-ym-role="frame-root"><section data-ym-role="frame-center"></section></main>',
                        roles: {
                            center: '[data-ym-role="frame-center"]'
                        },
                        defaultRole: "center",
                        requiredRoles: ["frame-root", "frame-center"]
                    }
                }
            }
        });

        expect(config.declared).toBe(true);
        expect(config.templates.Frame.html).toContain('data-ym-role="frame-root"');
        expect(config.templates.Frame.roles).toEqual({
            center: '[data-ym-role="frame-center"]'
        });
        expect(config.templates.Frame.defaultRole).toBe("center");
        expect(config.templates.Frame.requiredRoles).toEqual(["frame-root", "frame-center"]);
    });

    it("returns an empty template map when no theme config is declared", () => {
        expect(normalizeRuntimeThemeConfig({})).toEqual({
            declared: false,
            templates: {}
        });
        expect(diagnoseRuntimeThemeConfig({})).toEqual({
            healthy: true,
            summary: {
                templates: 0,
                issues: 0,
                errors: 0,
                warnings: 0
            },
            issues: []
        });
    });

    it("keeps explicit empty theme templates declared", () => {
        expect(normalizeRuntimeThemeConfig({
            theme: {
                templates: {}
            }
        })).toEqual({
            declared: true,
            templates: {}
        });
    });

    it("rejects invalid template descriptors", () => {
        expect(() => normalizeRuntimeThemeTemplateDescriptor({
            html: "",
            roles: {}
        }, "theme.templates.Frame")).toThrow("theme.templates.Frame.html must be a non-empty string");

        expect(() => normalizeRuntimeThemeTemplateDescriptor({
            html: "<main></main>",
            roles: {
                center: ""
            }
        }, "theme.templates.Frame")).toThrow("theme.templates.Frame.roles.center must be a non-empty string");

        expect(diagnoseRuntimeThemeConfig({
            theme: {
                templates: []
            }
        })).toEqual({
            healthy: false,
            summary: {
                templates: 0,
                issues: 1,
                errors: 1,
                warnings: 0
            },
            issues: [{
                code: "invalid-runtime-theme-config",
                severity: "error",
                message: "theme.templates must be an object",
                details: {}
            }]
        });
    });

});
