import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {extname, resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {base} from "../site/catalog.mjs";

const output = "site/.vitepress/dist/";
const types = {
    ".html": "text/html; charset=utf-8", ".mjs": "text/javascript", ".js": "text/javascript",
    ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
    ".woff2": "font/woff2", ".png": "image/png", ".ico": "image/x-icon"
};

async function serve(request, response, examples) {
    const pathname = new URL(request.url, "http://localhost").pathname;
    if (pathname === "/" || pathname === base.slice(0, -1)) {
        response.writeHead(302, {Location: base}).end();
        return;
    }
    const route = pathname.endsWith("/") ? pathname + "index.html" : pathname;
    const file = route.startsWith(base) ? output + route.slice(base.length)
        : examples && /^\/(dist|examples|docs\/assets\/brand)\//.test(route) ? route.slice(1) : "";
    const type = types[extname(file)];
    if (type && !file.includes("..")) {
        try {
            const body = await readFile(resolve(file));
            response.writeHead(200, {"Content-Type": type, "Cache-Control": "no-store"}).end(body);
            return;
        } catch (error) {
            if (error.code !== "ENOENT") throw error;
        }
    }
    response.writeHead(404).end();
}

export function createPreviewServer({examples = false} = {}) {
    return createServer((request, response) => {
        serve(request, response, examples).catch(() => response.writeHead(400).end());
    });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    if (!existsSync(output + "index.html")) throw new Error("Run npm run docs:build first");
    const port = Number(process.env.PORT || 4173);
    const server = createPreviewServer();
    server.listen(port, "127.0.0.1", () => console.log("Yoomount · http://127.0.0.1:" + server.address().port + base));
}
