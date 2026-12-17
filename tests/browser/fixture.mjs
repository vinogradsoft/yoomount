import {test as base, expect} from "@playwright/test";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname, resolve} from "node:path";

const types = {
    ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript",
    ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
    ".woff2": "font/woff2", ".png": "image/png", ".ico": "image/x-icon"
};

async function serve(request, response) {
    let path = new URL(request.url, "http://localhost").pathname;
    if (path.endsWith("/")) path += "index.html";
    try {
        const file = path.startsWith("/yoomount/")
            ? "site/.vitepress/dist/" + path.slice("/yoomount/".length)
            : path.slice(1);
        const type = types[extname(file)];
        if (type && /^(dist|examples|site\/\.vitepress\/dist)\//.test(file) && !file.includes("..")) {
            const body = await readFile(resolve(file));
            response.writeHead(200, {"Content-Type": type});
            return response.end(body);
        }
    } catch (error) {
        if (error.code !== "ENOENT") throw error;
    }
    response.writeHead(404).end();
}

export const test = base.extend({
    server: [async ({}, use) => {
        const server = createServer(serve);
        await new Promise((ready, fail) => server.once("error", fail).listen(0, "127.0.0.1", ready));
        try {
            await use("http://127.0.0.1:" + server.address().port);
        } finally {
            server.closeAllConnections();
            server.close();
        }
    }, {scope: "worker"}],
    baseURL: async ({server}, use) => use(server),
    page: async ({page}, use) => {
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        await use(page);
        expect(errors, "Unexpected browser errors").toEqual([]);
    }
});
export {expect};
