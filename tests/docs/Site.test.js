import fs from "node:fs";
import {describe, expect, it} from "vitest";
import {examples, guides} from "../../site/catalog.mjs";
import {englishExamples, englishGuides} from "../../site/english.mjs";

const editions = [
    ["docs/", guides, examples, "README.md"],
    ["docs/en/", englishGuides, englishExamples, "README.en.md"]
];

describe.each(editions)("documentation site in %s", (directory, sections, demos, readme) => {
    const articles = sections.flatMap(([, pages]) => pages.map(([, slug]) => slug));
    it("covers each guide once, including the component catalogue and architecture", () => {
        const paths = ["", "components/", "guides/", "reference/", "contributing/"].flatMap(prefix =>
            fs.readdirSync(directory + prefix).filter(name => name.endsWith(".md")).map(name => {
                if (name === "README.md") return prefix || "overview";
                return prefix + name.slice(0, -3);
            }));
        expect([...articles].sort()).toEqual(paths.sort());
        for (const [group, pages] of sections) {
            expect(group).toBeTruthy();
            for (const [title] of pages) expect(title).toBeTruthy();
        }
    });

    it("includes every example once and connects it to an existing article", () => {
        const ids = fs.readdirSync("examples", {withFileTypes: true}).filter(item => item.isDirectory())
            .map(item => item.name);
        expect(demos.map(item => item.id).sort()).toEqual(ids.sort());
        for (const item of demos) {
            expect(articles).toContain(item.guide);
            expect(item.group).toBeTruthy();
            expect(item.title).toBeTruthy();
            expect(item.summary).toBeTruthy();
            const instructions = fs.readFileSync("examples/" + item.id + "/" + readme, "utf8");
            expect(instructions.trim().split(/\n\n/).slice(2).join(" ")).toContain("main.js");
        }
    });
});

it("pairs the same heading levels across translated sections", () => {
    const levels = file => fs.readFileSync(file, "utf8")
        .replace(/^```[^\n]*\n[\s\S]*?^```$/gm, "").match(/^#{1,6}(?= )/gm);
    for (const [, pages] of guides) {
        for (const [, slug] of pages) {
            const page = slug === "overview" ? "README" : slug.endsWith("/") ? slug + "README" : slug;
            expect(levels("docs/en/" + page + ".md"), page).toEqual(levels("docs/" + page + ".md"));
        }
    }
});

it.each(["rooms", "lazy-plugin", "dnd-conversion", "queue", "migration"])("keeps the runnable %s snippets in sync", name => {
    const snippets = directory => fs.readFileSync(directory + "/guides/" + name + ".md", "utf8")
        .match(/^```js\n[\s\S]*?^```$/gm);
    expect(snippets("docs/en")).toEqual(snippets("docs"));
});
