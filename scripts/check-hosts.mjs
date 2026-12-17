import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {copyFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {chromium, expect} from "@playwright/test";
import webpack from "webpack";
import {startTestServer} from "./serve-preview.mjs";

const fixtures = fileURLToPath(new URL("../tests/fixtures/hosts/", import.meta.url));
const project = resolve(fixtures, "../../..");
const temp = mkdtempSync(join(tmpdir(), "yoomount-hosts-"));

function npm(cwd, ...args) {
    return execFileSync("npm", args, {cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"]});
}

function pack() {
    npm(project, "run", "build");
    const [result] = JSON.parse(npm(project, "pack", "--ignore-scripts", "--json", "--pack-destination", temp));
    return join(temp, result.filename);
}

// Resolve dependencies from a fresh project outside this checkout so a missing package export fails the build.
async function build(name, archive) {
    const dir = join(temp, name);
    const site = join(dir, "site");
    mkdirSync(site, {recursive: true});
    mkdirSync(join(dir, "app"));
    for (const file of ["page.js", "connect.js"]) copyFileSync(join(fixtures, file), join(dir, file));
    for (const file of ["index.html", "layout.json"]) copyFileSync(join(fixtures, file), join(site, file));
    copyFileSync(join(fixtures, name, "main.js"), join(dir, "app/main.js"));
    const flags = ["--no-audit", "--no-fund", "--ignore-scripts", "--prefer-offline"];
    if (name === "plain") {
        writeFileSync(join(dir, "package.json"), JSON.stringify({private: true, type: "module"}));
    } else {
        for (const file of ["package.json", "package-lock.json"])
            copyFileSync(join(fixtures, name, file), join(dir, file));
        npm(dir, "ci", ...flags);
    }
    npm(dir, "install", "--no-save", ...flags, archive);
    const result = await new Promise((ok, fail) =>
        webpack(
            {
                context: dir,
                entry: "./page.js",
                mode: "development",
                devtool: false,
                output: {filename: "bundle.js", path: site},
                module: {
                    rules: [
                        {
                            test: /\.css$/,
                            use: [import.meta.resolve("style-loader"), import.meta.resolve("css-loader")].map(
                                fileURLToPath
                            )
                        }
                    ]
                },
                plugins: [
                    new webpack.DefinePlugin({
                        __VUE_OPTIONS_API__: true,
                        __VUE_PROD_DEVTOOLS__: false,
                        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false
                    })
                ]
            },
            (error, stats) => (error ? fail(error) : ok(stats))
        )
    );
    if (result.hasErrors() || result.hasWarnings())
        throw new Error(result.toString({all: false, errors: true, warnings: true}));
    return site;
}

async function exercise(browser, site, name) {
    const {server, origin} = await startTestServer(site);
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
        if (["warning", "error"].includes(message.type())) errors.push(message.location().url + " " + message.text());
    });
    try {
        await page.goto(origin);
        const toggle = page.getByRole("button", {name: /^(Open|Close)$/});
        const editors = page.locator("[data-ym-editor]");
        // Unmount before the first configuration arrives, even under React Strict Mode's extra setup.
        let resume;
        const pending = new Promise(resolve => {
            resume = resolve;
        });
        let delayed = true;
        await page.route("**/layout.json", async route => {
            if (delayed) await pending;
            await route.continue();
        });
        const requested = page.waitForRequest("**/layout.json");
        await toggle.click();
        await requested;
        await toggle.click();
        await expect(page.locator("#app > div")).toHaveCount(0);
        delayed = false;
        resume();
        for (let i = 0; i < 3; i++) {
            await toggle.click();
            await expect(editors).toHaveCount(1);
            await expect(editors.locator('[data-ym-role="frame-root"]')).toHaveCSS("display", "flex");
            await expect(page.locator("[data-ym-state-selected]")).toHaveAttribute("data-ym-context-id", "draft");
            await page.getByText("Notes", {exact: true}).click();
            await expect(page.locator("[data-ym-state-selected]")).toHaveAttribute("data-ym-context-id", "notes");
            await expect.poll(() => page.workers().length).toBe(1);
            await toggle.click();
            await expect(editors).toHaveCount(0);
            await expect.poll(() => page.workers().length).toBe(0);
        }
        assert.equal(await page.evaluate(() => Boolean(globalThis.Yoomount || globalThis.__YM_DEBUG_BUS__)), false);
        assert.deepEqual(errors, []);
        console.log(name + " passed · canceled load, CSS, tab selection, worker shutdown and three remounts");
    } catch (error) {
        throw new Error([name, ...errors, error.message].join("\n"), {cause: error});
    } finally {
        await page.close();
        server.closeAllConnections();
        server.close();
    }
}

let browser;
try {
    const archive = process.argv[2] ? resolve(process.argv[2]) : pack();
    browser = await chromium.launch(
        process.env.CHROME_BIN ? {executablePath: process.env.CHROME_BIN} : {channel: "chrome"}
    );
    for (const name of ["plain", "react", "vue"]) await exercise(browser, await build(name, archive), name);
} finally {
    await browser?.close();
    rmSync(temp, {recursive: true, force: true});
}
