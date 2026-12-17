const fs = require("fs");
const {runBrowserChecks} = require("./browser-smoke.js");
const os = require("os");
const path = require("path");
const {spawnSync} = require("child_process");
const {gzipSync} = require("node:zlib");
const webpack = require("webpack");

function parseArgs(argv) {
    let args = {
        chromePath: process.env.CHROME_BIN,
        keepTemp: false
    };

    for (let i = 0; i < argv.length; i++) {
        let value = argv[i];
        if (value === "--chrome" && typeof argv[i + 1] === "string") {
            args.chromePath = argv[i + 1];
            i += 1;
            continue;
        }
        if (value === "--pack-destination") {
            if (!argv[i + 1]) throw new Error("Expected a directory after --pack-destination");
            args.packDestination = path.resolve(argv[++i]);
            continue;
        }
        if (value === "--keep-temp") {
            args.keepTemp = true;
        }
    }

    return args;
}

function run(command, commandArgs, options = {}) {
    let result = spawnSync(command, commandArgs, {
        cwd: options.cwd,
        env: options.env,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"]
    });

    if (result.status !== 0) {
        throw new Error([
            "Command failed: " + command + " " + commandArgs.join(" "),
            "cwd: " + options.cwd,
            result.stdout,
            result.stderr
        ].join("\n"));
    }

    return {
        stdout: result.stdout,
        stderr: result.stderr
    };
}

function listFiles(dir, prefix = "") {
    let result = [];
    for (let entry of fs.readdirSync(dir, {withFileTypes: true})) {
        let relativePath = prefix ? prefix + "/" + entry.name : entry.name;
        let fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            result.push(...listFiles(fullPath, relativePath));
        } else if (entry.isFile()) {
            result.push(relativePath);
        }
    }
    return result.sort();
}

function isForbiddenPackageFile(filePath) {
    return filePath === "src" ||
        filePath.startsWith("src/") ||
        filePath === "tests" ||
        filePath.startsWith("tests/") ||
        filePath === "smoke" ||
        filePath.startsWith("smoke/") ||
        filePath === "scripts" ||
        filePath.startsWith("scripts/") ||
        filePath === "docs/work" ||
        filePath.startsWith("docs/work/") ||
        filePath.startsWith("dist/dev-") ||
        filePath.startsWith("dist/assets/") ||
        filePath.endsWith(".map");
}

function assertEqualArray(actual, expected, label) {
    let actualJson = JSON.stringify(actual, null, 2);
    let expectedJson = JSON.stringify(expected, null, 2);
    if (actualJson !== expectedJson) {
        throw new Error(label + " mismatch\nexpected:\n" + expectedJson + "\nactual:\n" + actualJson);
    }
}

function createConsumerHtml(installedPackageDir, name = "README.md") {
    const readme = fs.readFileSync(path.join(installedPackageDir, name), "utf8");
    const example = readme.match(/```html\r?\n([\s\S]*?)\r?\n```/);
    if (!example) throw new Error("Missing runnable HTML in README");
    return example[1].replace("</body>", `
        <pre id="package-smoke-report">{}</pre>
        <script>
        addEventListener("load", async () => {
            function finish(report) {
                document.body.dataset.packageSmokeStatus = report.ok ? "ok" : "failed";
                document.getElementById("package-smoke-report").textContent = JSON.stringify(report);
            }
            async function until(test, action) {
                for (let i = 0; i < 100; i++) {
                    if (test()) return;
                    await new Promise(resolve => setTimeout(resolve, 20));
                }
                throw new Error("README example failed to " + action);
            }
            try {
                const api = window.Yoomount;
                const tabs = () => document.querySelectorAll('[data-ym-role="tab-root"]');
                await until(() => tabs().length === 2, "render two tabs");
                const styled = getComputedStyle(document.querySelector('[data-ym-role="frame-root"]')).display === "flex";
                tabs()[1].querySelector('[data-ym-role="tab-title"]').click();
                await until(() => tabs()[1].hasAttribute("data-ym-state-selected"), "select the second tab");
                tabs()[1].querySelector('[data-ym-role="tab-close-trigger"]').click();
                await until(() => tabs().length === 1, "close the tab");
                const exportsPresent = Boolean(api.components.TabbedPane && api.components.ExternalPluginHost &&
                    api.bus.DomBoundExternalPlugin && api.theme.createDataRoleTemplate);
                const worker = new Worker("./dist/queue-worker.js");
                const echoed = new Promise((resolve, reject) => {
                    worker.onmessage = event => resolve(event.data.name === "probe");
                    worker.onerror = () => reject(new Error("Cannot start queue worker"));
                });
                worker.postMessage({body: {name: "probe"}});
                const workerReady = await echoed;
                worker.terminate();
                finish({ok: styled && exportsPresent && workerReady, styled, exportsPresent, workerReady});
            } catch (error) {
                finish({ok: false, error: String(error.stack || error)});
            }
        });
        </script></body>`);
}

async function buildModuleConsumers(consumerDir, site) {
    const fixture = path.resolve(__dirname, "../tests/fixtures/package-consumer");
    fs.copyFileSync(path.join(fixture, "app.js"), path.join(consumerDir, "app.js"));
    fs.copyFileSync(path.join(fixture, "typed.mts"), path.join(consumerDir, "typed.mts"));
    const tsc = path.resolve(path.dirname(require.resolve("typescript/package.json")), "bin/tsc");
    run(process.execPath, [tsc, "--strict", "--noEmit", "--module", "nodenext", "--target", "es2022",
        "--noUncheckedSideEffectImports", "typed.mts"], {cwd: consumerDir});
    const stats = await new Promise((resolve, reject) => webpack({
        context: consumerDir,
        entry: "./app.js",
        mode: "development",
        devtool: false,
        output: {filename: "consumer.js", path: site},
        module: {rules: [{test: /\.css$/, use: [require.resolve("style-loader"), require.resolve("css-loader")]}]}
    }, (error, result) => error ? reject(error) : resolve(result)));
    if (stats.hasErrors() || stats.hasWarnings()) {
        throw new Error(stats.toString({all: false, errors: true, warnings: true}));
    }
    const page = `<!doctype html><body><pre id="package-smoke-report">{}</pre>
        <script>window.finish = report => {
            document.body.dataset.packageSmokeStatus = report.ok ? "ok" : "failed";
            document.querySelector("pre").textContent = JSON.stringify(report);
        };</script>`;
    fs.writeFileSync(path.join(site, "fixture.manifest.js"), 'export default {identity: {id: "Notes"}};');
    fs.writeFileSync(path.join(site, "webpack.html"), page + '<script src="consumer.js"></script>');
    fs.writeFileSync(path.join(site, "esm.html"), page + `<script type="module">
        import {app} from "./dist/yoomount.mjs";
        const {frame} = await app.startDefaultYoomountApp();
        finish({ok: !window.Yoomount && frame.getHtml().get().isConnected});
    </script>`);
}

function measureBundles(site) {
    const sizes = {};
    for (const name of ["yoomount.js", "yoomount.mjs"]) {
        const bytes = gzipSync(fs.readFileSync(path.join(site, "dist", name))).length;
        if (bytes > 250 * 1024) throw new Error(name + " exceeds 250 KiB gzip: " + bytes);
        sizes[name] = bytes;
    }
    return sizes;
}

async function main() {
    let args = parseArgs(process.argv.slice(2));
    let repoRoot = path.resolve(__dirname, "..");
    let packageJson = require(path.join(repoRoot, "package.json"));
    let tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "yoomount-package-consumer-"));
    let packDir = path.join(tempRoot, "pack");
    let consumerDir = path.join(tempRoot, "consumer");
    let npmCacheDir = path.join(tempRoot, "npm-cache");
    let env = Object.assign({}, process.env, {
        npm_config_cache: npmCacheDir
    });

    fs.mkdirSync(packDir, {recursive: true});
    fs.mkdirSync(consumerDir, {recursive: true});

    try {
        run("npm", ["run", "build"], {
            cwd: repoRoot,
            env: env
        });

        let packOutput = run("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", packDir], {
            cwd: repoRoot,
            env: env
        });
        let packReport = JSON.parse(packOutput.stdout)[0];
        let tarballPath = path.join(packDir, packReport.filename);
        if (!fs.existsSync(tarballPath)) {
            throw new Error("Package tarball was not created: " + tarballPath);
        }

        fs.writeFileSync(path.join(consumerDir, "package.json"), JSON.stringify({
            private: true,
            name: "yoomount-package-consumer-smoke",
            version: "1.0.0"
        }, null, 2));

        run("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund", tarballPath], {
            cwd: consumerDir,
            env: env
        });

        let installedPackageDir = path.join(consumerDir, "node_modules", "yoomount");
        let installedPackageJson = require(path.join(installedPackageDir, "package.json"));
        let expectedFiles = ["package.json"].concat(packageJson.files).sort();
        let packedFiles = packReport.files.map((entry) => entry.path).sort();
        let installedFiles = listFiles(installedPackageDir);
        let forbiddenFiles = installedFiles.filter(isForbiddenPackageFile);

        assertEqualArray(packedFiles, expectedFiles, "packed files");
        assertEqualArray(installedFiles, expectedFiles, "installed files");
        assertEqualArray(forbiddenFiles, [], "forbidden installed files");

        if (installedPackageJson.main !== packageJson.main ||
            installedPackageJson.browser !== packageJson.browser ||
            JSON.stringify(installedPackageJson.exports) !== JSON.stringify(packageJson.exports)) {
            throw new Error("Installed package entrypoints do not match source package.json");
        }

        const site = path.join(consumerDir, "site");
        fs.cpSync(path.join(installedPackageDir, "dist"), path.join(site, "dist"), {recursive: true});
        fs.writeFileSync(path.join(site, "index.html"), createConsumerHtml(installedPackageDir));
        fs.writeFileSync(path.join(site, "ru.html"), createConsumerHtml(installedPackageDir, "README.ru.md"));
        await buildModuleConsumers(consumerDir, site);
        const checks = await runBrowserChecks({chromePath: args.chromePath, consumerDir: site}, {
            index: "/index.html",
            ru: "/ru.html",
            esm: "/esm.html",
            webpack: "/webpack.html"
        });
        const gzipBytes = measureBundles(site);
        if (args.packDestination) {
            fs.mkdirSync(args.packDestination, {recursive: true});
            fs.copyFileSync(tarballPath, path.join(args.packDestination, packReport.filename), fs.constants.COPYFILE_EXCL);
        }

        process.stdout.write(JSON.stringify({
            ok: true,
            tempRoot: args.keepTemp ? tempRoot : null,
            tarball: path.basename(tarballPath),
            entryCount: installedFiles.length,
            gzipBytes,
            browser: checks.index,
            russian: checks.ru,
            esm: checks.esm,
            webpack: checks.webpack
        }, null, 2) + "\n");
    } finally {
        if (!args.keepTemp) {
            fs.rmSync(tempRoot, {recursive: true, force: true});
        }
    }
}

main().catch(function (error) {
    process.stderr.write(String(error && error.stack ? error.stack : error) + "\n");
    process.exitCode = 1;
});
