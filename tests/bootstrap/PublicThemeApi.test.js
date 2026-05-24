import {describe, expect, it} from "vitest";
import * as bootstrapApi from "../../src/public/bootstrap.js";
import * as componentsApi from "../../src/public/components.js";
import * as themeApi from "../../src/public/theme.js";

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

});
