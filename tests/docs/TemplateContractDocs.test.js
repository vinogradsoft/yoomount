import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";
import {createComponentTemplateCases} from "../support/componentTemplateContract.js";

function readTemplateContract() {
    return readFileSync(new URL("../../docs/template-contract.md", import.meta.url), "utf8");
}

function createDocumentedTemplateCases() {
    return createComponentTemplateCases().concat([{
        typeName: "BasicButton",
        roles: ["icon-button-root"]
    }]);
}

function hasComponentSection(contract, typeName) {
    let escapedTypeName = typeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let sectionPattern = new RegExp("^### .*\\b" + escapedTypeName + "\\b.*$", "m");
    return sectionPattern.test(contract);
}

describe("Template contract docs", () => {

    it("documents each platform component template inventory entry", () => {
        let contract = readTemplateContract();
        let missingSections = createDocumentedTemplateCases()
            .map((entry) => entry.typeName)
            .filter((typeName) => !hasComponentSection(contract, typeName));

        expect(missingSections).toEqual([]);
    });

    it("documents required role markers from the template inventory", () => {
        let contract = readTemplateContract();
        let missingRoles = [];
        let cases = createDocumentedTemplateCases();

        for (let i = 0; i < cases.length; i++) {
            let roles = Array.isArray(cases[i].roles) ? cases[i].roles : [];
            for (let j = 0; j < roles.length; j++) {
                if (!contract.includes("- `" + roles[j] + "`")) {
                    missingRoles.push(cases[i].typeName + ":" + roles[j]);
                }
            }
        }

        expect(missingRoles).toEqual([]);
    });

    it("documents the public template replacement flow", () => {
        let contract = readTemplateContract();

        expect(contract).toContain("Yoomount.theme.ThemeManager");
        expect(contract).toContain("Yoomount.theme.createRoleTemplate");
        expect(contract).toContain("createDataRoleTemplate");
        expect(contract).toContain("Yoomount.theme.applyRuntimeThemeConfig");
        expect(contract).toContain("Yoomount.theme.diagnoseRuntimeThemeConfig");
        expect(contract).toContain('"templatePack": "studio"');
        expect(contract).toContain('"templates"');
        expect(contract).toContain("slot-resize-handle");
    });

    it("documents DockArea side projection and empty drop lane", () => {
        let contract = readTemplateContract();

        expect(contract).toContain("Side component ordering is owned by `DockArea`, not by `Frame`.");
        expect(contract).toContain("Empty `dock-area-items` remains a small drop lane");
        expect(contract).toContain("setDockItemMovable(false)");
        expect(contract).toContain("state.dockItemMovable: false");
        expect(contract).toContain("new\n");
        expect(contract).toContain("templates and components should not model dock movement as Frame ownership");
    });

});
