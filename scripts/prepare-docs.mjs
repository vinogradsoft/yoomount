import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {base, examples, guides, repo} from "../site/catalog.mjs";

const generated = "site/content";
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

function guideFile(slug) {
    if (slug === "overview") return "docs/README.md";
    return "docs/" + (slug.endsWith("/") ? slug + "README" : slug) + ".md";
}

function link(file, href) {
    if (/^(https?:|mailto:|#)/.test(href)) return href;
    const [target, hash] = href.split("#");
    const anchor = hash ? "#" + hash : "";
    const resolved = path.posix.join(path.posix.dirname(file), target);
    if (resolved.startsWith("docs/assets/")) return resolved.slice("docs".length) + anchor;
    if (resolved === "docs/README.md") return "/overview.md" + anchor;
    if (resolved.startsWith("docs/") && resolved.endsWith(".md")) {
        return resolved.slice("docs".length).replace(/\/README\.md$/, "/index.md") + anchor;
    }
    if (["examples/", "examples", "examples/README.md"].includes(resolved)) return "/examples/index.md";
    const example = /^examples\/([^/]+)\/(.*)$/.exec(resolved);
    if (example) {
        const [, id, source] = example;
        const query = !source || source === "README.md" ? "" : "#file-" + source;
        return "/examples/" + id + ".md" + query;
    }
    return repo + (resolved.endsWith("/") ? "/tree/main/" : "/blob/main/") + resolved + anchor;
}

function markdown(file, value) {
    return value.replace(/^```[^\n]*\n[\s\S]*?^```$|\]\(([^)\s]+)\)/gm, (text, href) =>
        href ? "](" + link(file, href) + ")" : text
    );
}

function guide(slug) {
    const file = guideFile(slug);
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
    write(output + ".md", `---\neditUrl: ${repo}/edit/main/${file}\n---\n\n${body}`);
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

function examplePage(item) {
    const dir = "examples/" + item.id;
    const sources = files(dir)
        .filter(name => code.test(name))
        .sort();
    const ordered = ["main.js", "index.html", ...sources.filter(name => !["main.js", "index.html"].includes(name))];
    for (const source of ordered) {
        const file = dir + "/" + source;
        write("public/live/" + file, live(file));
    }
    const file = dir + "/README.md";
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
        ...ordered.map((name, i) => sourceSlot(dir, name, i) + "\n"),
        "</ExampleWorkspace>",
        ""
    ].join("\n");
    write("examples/" + item.id + ".md", page);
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
        examplePage(item);
    }
    for (const file of ["index.html", "gallery.css"]) {
        write("public/live/examples/" + file, live("examples/" + file));
    }
    for (const [, pages] of guides) {
        for (const [, slug] of pages) guide(slug);
    }
    write("index.md", "---\nlayout: page\nsidebar: false\ntitle: Yoomount\n---\n\n<YoomountHome />\n");
    write("examples/index.md", "---\nlayout: page\nsidebar: false\ntitle: Примеры\n---\n\n<ExampleGallery />\n");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    prepareDocs();
    console.log(`Prepared ${guides.flatMap(([, pages]) => pages).length} articles and ${examples.length} examples`);
}
