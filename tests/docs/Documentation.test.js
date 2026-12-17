import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {describe, expect, it} from "vitest";
import {createComponentTemplateCases} from "../support/componentTemplateContract.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), "utf8");

function markdown(dir) {
    return fs.readdirSync(path.join(root, dir), {withFileTypes: true}).flatMap(entry => {
        const file = path.join(dir, entry.name);
        if (file === "docs/work") return [];
        if (entry.isDirectory()) return markdown(file);
        return file.endsWith(".md") ? [file] : [];
    });
}

const documents = [
    "README.md", "README.ru.md", "CONTRIBUTING.md", "SECURITY.md", "CHANGELOG.md", "src/themes/studio/README.md",
    "site/README.md", ...markdown("docs"), ...markdown("examples"), ...markdown("playground")
];

describe("published documentation", () => {
    it.each(documents)("resolves local links, images and JSON in %s", file => {
        const text = read(file);
        for (const [, href] of text.matchAll(/(?:\]\(|<(?:source|img)\b[^>]*?\s(?:src|srcset)=")([^)"\s]+)[)"]/g)) {
            if (/^(https?:|mailto:|#)/.test(href)) continue;
            const target = path.resolve(root, path.dirname(file), decodeURIComponent(href.split("#")[0]));
            expect(target.startsWith(root) && fs.existsSync(target), file + " → " + href).toBe(true);
        }
        for (const [, json] of text.matchAll(/```json\n([\s\S]+?)\n```/g)) {
            expect(() => JSON.parse(json)).not.toThrow();
        }
    });

    it.each(["docs", "docs/en"])("cross-checks %s template roles against components and aliases", directory => {
        const rows = read(directory + "/reference/templates.md").split("\n");
        for (const {typeName, roles} of [...createComponentTemplateCases(),
            {typeName: "BasicButton", roles: ["icon-button-root"]}]) {
            const row = rows.find(line => line.startsWith("| `" + typeName + "` |"));
            expect(row, typeName).toBeDefined();
            for (const role of roles) expect(row).toContain("`" + role + "`");
        }
    });

    it("links every standalone example from the gallery and both catalogues", () => {
        const gallery = read("examples/index.html");
        const catalogue = read("examples/README.md");
        const english = read("examples/README.en.md");
        for (const entry of fs.readdirSync(path.join(root, "examples"), {withFileTypes: true})) {
            if (!entry.isDirectory()) continue;
            expect(gallery).toContain("/examples/" + entry.name + "/");
            expect(catalogue).toContain("(" + entry.name + "/)");
            expect(english).toContain("(" + entry.name + "/README.en.md)");
            for (const file of ["index.html", "main.js", "README.md", "README.en.md"]) {
                expect(fs.existsSync(path.join(root, "examples", entry.name, file))).toBe(true);
            }
        }
    });
});
