// Check the final static pages, including URLs inside the unbundled demos.
import {existsSync, readFileSync, readdirSync} from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {base, examples, guides} from "../site/catalog.mjs";

const output = "site/.vitepress/dist";
const pages = readdirSync(output, {recursive: true}).filter(file => file.endsWith(".html"));
const here = new URL(base, "http://localhost");
const problems = [];
const asset = file => path.join(output, file);
const anchors = new Map(
    pages.map(file => {
        const html = readFileSync(asset(file), "utf8");
        return [file, new Set(Array.from(html.matchAll(/\sid="([^"]+)"/g), match => match[1]))];
    })
);

function check(source, href) {
    const url = new URL(href, new URL(source, here));
    if (url.origin !== here.origin) return;
    const pathname = decodeURIComponent(url.pathname);
    const file = pathname.slice(base.length) + (pathname.endsWith("/") ? "index.html" : "");
    if (!pathname.startsWith(base) || !existsSync(asset(file))) {
        problems.push(source + " → " + href);
        return;
    }
    if (url.hash.startsWith("#file-")) {
        const name = decodeURIComponent(url.hash.slice(6));
        const source = file.replace(/^en\//, "").replace(/\.html$/, "/");
        if (!existsSync(asset("live/" + source + name))) {
            problems.push(source + " → " + href);
        }
    } else if (url.hash && anchors.has(file) && !anchors.get(file).has(decodeURIComponent(url.hash.slice(1)))) {
        problems.push(source + " → " + href);
    }
}

for (const page of pages) {
    const html = readFileSync(asset(page), "utf8");
    if (!page.startsWith("live/") && page !== "404.html") {
        const english = page.startsWith("en/");
        const translation = english ? page.slice(3) : "en/" + page;
        assert.ok(anchors.has(translation), "Missing translation for " + page);
        assert.ok(html.includes(english ? 'lang="en-US"' : 'lang="ru-RU"'), "Unexpected language in " + page);
        for (const [, id] of html.matchAll(/<h[1-6] [^>]*?\bid="([^"]+)"/g)) {
            assert.ok(anchors.get(translation).has(id), "Missing section in " + translation + "#" + id);
        }
    }
    for (const [, href] of html.matchAll(/<(?:a|script|link|iframe|img)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
        check(page, href);
    }
    assert.ok(!html.includes("undefined/edit") && !html.includes("edit/main/undefined"), page);
}
for (const [, group] of guides) {
    for (const [, slug] of group) {
        assert.ok(pages.includes((slug.endsWith("/") ? slug + "index" : slug) + ".html"), slug);
    }
}
for (const item of examples) {
    const subdir = "examples/" + item.id;
    assert.ok(pages.includes(subdir + ".html"), subdir);
    assert.ok(pages.includes("live/" + subdir + "/index.html"), subdir);
    for (const source of readdirSync(asset("live/" + subdir)).filter(file => file.endsWith(".js"))) {
        const file = "live/" + subdir + "/" + source;
        const content = readFileSync(asset(file), "utf8");
        for (const [, href] of content.matchAll(/["']((?:\.\/|\/)[^"' \n]+\.(?:html|m?js|css|svg))["']/g)) {
            check(file, href);
        }
    }
}
assert.deepEqual(problems, [], "Broken URLs in site output");
console.log("Verified local links in " + pages.length + " HTML files under " + base);
