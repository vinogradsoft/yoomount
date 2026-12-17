import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {base, examples, guides, repo} from "../site/catalog.mjs";
import {englishExamples, englishGuides} from "../site/english.mjs";

const generated = "site/content";
const editions = [
    {prefix: "", gallery: "Примеры", guides, examples, readme: "README.md"},
    {prefix: "en/", gallery: "Examples", guides: englishGuides, examples: englishExamples, readme: "README.en.md"}
];
const read = file => fs.readFileSync(file, "utf8");
const files = dir =>
    fs
        .readdirSync(dir, {withFileTypes: true})
        .filter(file => file.isFile())
        .map(file => file.name);
const code = /\.(js|html|css|svg)$/;

function write(file, value) {
    const dest = path.join(generated, file);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    const bytes = Buffer.from(value);
    if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(bytes)) fs.writeFileSync(dest, bytes);
}

function live(file) {
    return read(file)
        .replace(/(["'])\/(dist|examples)\//g, "$1" + base + "live/$2/")
        .replaceAll("/docs/assets/brand/", base + "brand/");
}

function guideFile(slug, prefix) {
    const name = slug === "overview" ? "README" : slug.endsWith("/") ? slug + "README" : slug;
    return "docs/" + prefix + name + ".md";
}

function link(file, href) {
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    const [target, hash] = href.split("#");
    const anchor = hash ? "#" + hash : "";
    const resolved = path.posix.join(path.posix.dirname(file), target);
    if (resolved.startsWith("docs/assets/")) return resolved.slice("docs".length) + anchor;
    if (resolved === "docs/README.md") return "/overview.md" + anchor;
    if (resolved === "docs/en/README.md") return "/en/overview.md" + anchor;
    if (resolved.startsWith("docs/") && resolved.endsWith(".md")) {
        return resolved.slice("docs".length).replace(/\/README\.md$/, "/index.md") + anchor;
    }
    const prefix = file.startsWith("docs/en/") || file.endsWith("/README.en.md") ? "/en/" : "/";
    if (/^examples(?:\/(?:README(?:\.en)?\.md)?)?$/.test(resolved)) return prefix + "examples/index.md";
    const example = /^examples\/([^/]+)\/(.*)$/.exec(resolved);
    if (example) {
        const [, id, source] = example;
        const query = !source || /^README(?:\.en)?\.md$/.test(source) ? "" : "#file-" + source;
        return prefix + "examples/" + id + ".md" + query;
    }
    return repo + (resolved.endsWith("/") ? "/tree/main/" : "/blob/main/") + resolved + anchor;
}

function markdown(file, value) {
    return value.replace(/^```[^\n]*\n[\s\S]*?^```$|\]\(([^)\s]+)\)/gm, (text, href) =>
        href ? "](" + link(file, href) + ")" : text
    );
}

function guide(slug, {prefix, examples}) {
    const file = guideFile(slug, prefix);
    const output = slug.endsWith("/") ? slug + "index" : slug;
    let body = markdown(file, read(file));
    const example = examples.find(item => item.guide === slug);
    if (example) {
        const slot = `<DemoLink example="${example.id}" />`;
        // Place the demo after the introduction. On the website it replaces the still image.
        if (example.image && body.includes("](/assets/" + example.image + ".png)")) {
            body = body.replace(/^!\[.*?\]\(\/assets\/[^)]+\)$/m, slot);
        } else {
            body = body.replace(/^# .+\n\n[^\n]+/, first => first + "\n\n" + slot);
        }
    }
    // Include the other edition's outline so a heading edit also refreshes its translated anchors.
    const outline = read(guideFile(slug, prefix ? "" : "en/"))
        .replace(/^```[^\n]*\n[\s\S]*?^```$/gm, "")
        .match(/^#{1,6} .+$/gm);
    write(
        prefix + output + ".md",
        [
            "---",
            `editUrl: ${repo}/edit/main/${file}`,
            "translatedOutline: " + JSON.stringify(outline.join("\n")),
            "---",
            "",
            body
        ].join("\n")
    );
}

function sourceSlot(dir, file, i) {
    const language = file.split(".").pop();
    return [
        `<template #file${i}>`,
        "",
        "````" + (language === "svg" ? "xml" : language),
        read(dir + "/" + file).trimEnd(),
        "````",
        "",
        "</template>"
    ].join("\n");
}

function prepareExample(item) {
    const dir = "examples/" + item.id;
    const sources = files(dir)
        .filter(name => code.test(name))
        .sort();
    const ordered = ["main.js", "index.html", ...sources.filter(name => !["main.js", "index.html"].includes(name))];
    for (const source of ordered) {
        const file = dir + "/" + source;
        write("public/live/" + file, live(file));
    }
    const slots = ordered.map((name, i) => sourceSlot(dir, name, i) + "\n");
    for (const edition of editions) {
        const translated = edition.examples.find(example => example.id === item.id);
        examplePage(translated, edition, ordered, slots);
    }
}

function examplePage(item, {prefix, readme}, ordered, slots) {
    const file = "examples/" + item.id + "/" + readme;
    const explanation = markdown(file, read(file).trim().split(/\n\n/).slice(2).join("\n\n"));
    const page = [
        "---",
        "layout: page",
        "sidebar: false",
        "title: " + JSON.stringify(item.title),
        "description: " + JSON.stringify(item.summary),
        "source: " + file,
        "---",
        "",
        `<ExampleWorkspace example="${item.id}" files="${ordered.join(",")}">`,
        "",
        "<template #explanation>",
        "",
        explanation,
        "",
        "</template>",
        "",
        ...slots,
        "</ExampleWorkspace>",
        ""
    ].join("\n");
    write(prefix + "examples/" + item.id + ".md", page);
}

export function prepareDocs({watch = false} = {}) {
    // Copy the published surface only. A local IDE build may contain other plugins and private entries.
    const pack = JSON.parse(read("package.json"));
    const assets = pack.files.filter(name => name.startsWith("dist/"));
    // Webpack replaces dist/ before the schemas are ready. Keep the last complete demo while it rebuilds.
    if (!watch || assets.every(file => fs.existsSync(file))) {
        for (const file of assets) write("public/live/" + file, fs.readFileSync(file));
    }
    for (const file of ["yoomount.svg", "yoomount-dark.svg", "yoomount-icon.svg"]) {
        write("public/brand/" + file, fs.readFileSync("docs/assets/brand/" + file));
    }
    for (const item of examples) {
        if (item.image)
            write("public/assets/" + item.image + ".png", fs.readFileSync("docs/assets/" + item.image + ".png"));
        prepareExample(item);
    }
    for (const file of ["index.html", "gallery.css"]) {
        write("public/live/examples/" + file, live("examples/" + file));
    }
    for (const edition of editions) {
        for (const [, pages] of edition.guides) {
            for (const [, slug] of pages) guide(slug, edition);
        }
        write(
            edition.prefix + "index.md",
            "---\nlayout: page\nsidebar: false\ntitle: Yoomount\n---\n\n<YoomountHome />\n"
        );
        write(
            edition.prefix + "examples/index.md",
            `---\nlayout: page\nsidebar: false\ntitle: ${edition.gallery}\n---\n\n<ExampleGallery />\n`
        );
    }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    prepareDocs();
    console.log(
        `Prepared ${guides.flatMap(([, pages]) => pages).length} articles and ${examples.length} examples in ${editions.length} languages`
    );
}
