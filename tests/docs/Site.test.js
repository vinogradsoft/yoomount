import fs from "node:fs";
import {describe, expect, it} from "vitest";
import {examples, guides} from "../../site/catalog.mjs";

describe("documentation site", () => {
    it("covers each guide once, including the component catalogue and architecture", () => {
        const paths = ["", "components/", "guides/", "reference/", "contributing/"].flatMap(prefix =>
            fs.readdirSync("docs/" + prefix).filter(name => name.endsWith(".md")).map(name => {
                if (name === "README.md") return prefix || "overview";
                return prefix + name.slice(0, -3);
            }));
        expect(guides.flatMap(([, pages]) => pages.map(([, slug]) => slug)).sort()).toEqual(paths.sort());
    });

    it("includes every example once and connects it to an existing article", () => {
        const ids = fs.readdirSync("examples", {withFileTypes: true}).filter(item => item.isDirectory())
            .map(item => item.name);
        expect(examples.map(item => item.id).sort()).toEqual(ids.sort());
        const articles = guides.flatMap(([, pages]) => pages.map(([, slug]) => slug));
        for (const item of examples) expect(articles).toContain(item.guide);
    });
});
