const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const {spawn, spawnSync} = require("child_process");

function parseArgs(argv) {
    let args = {
        chromePath: process.env.CHROME_BIN || "google-chrome",
        keepTemp: false
    };

    for (let i = 0; i < argv.length; i++) {
        let value = argv[i];
        if (value === "--chrome" && typeof argv[i + 1] === "string") {
            args.chromePath = argv[i + 1];
            i += 1;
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

function getMimeType(filePath) {
    let ext = path.extname(filePath).toLowerCase();
    if (ext === ".html") {
        return "text/html; charset=utf-8";
    }
    if (ext === ".js") {
        return "application/javascript; charset=utf-8";
    }
    if (ext === ".json") {
        return "application/json; charset=utf-8";
    }
    if (ext === ".md") {
        return "text/markdown; charset=utf-8";
    }
    return "application/octet-stream";
}

function resolveServerPath(rootDir, requestUrl) {
    let requestPath = decodeURIComponent(new URL(requestUrl, "http://127.0.0.1").pathname);
    let relativePath = requestPath === "/" ? "/index.html" : requestPath;
    let filePath = path.normalize(path.join(rootDir, relativePath));
    if (!filePath.startsWith(rootDir)) {
        return null;
    }
    return filePath;
}

function createStaticServer(rootDir) {
    let server = http.createServer(function (req, res) {
        let filePath = resolveServerPath(rootDir, req.url || "/");
        if (filePath == null) {
            res.writeHead(403);
            res.end("Forbidden");
            return;
        }

        fs.readFile(filePath, function (error, data) {
            if (error) {
                res.writeHead(404);
                res.end("Not found");
                return;
            }

            res.writeHead(200, {
                "Content-Type": getMimeType(filePath),
                "Cache-Control": "no-store"
            });
            res.end(data);
        });
    });

    return new Promise(function (resolve, reject) {
        server.on("error", reject);
        server.listen(0, "127.0.0.1", function () {
            let address = server.address();
            resolve({
                server: server,
                origin: "http://127.0.0.1:" + address.port
            });
        });
    });
}

function runChrome(url, chromePath) {
    let userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "yoomount-package-chrome-"));
    let args = [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-background-networking",
        "--disable-sync",
        "--disable-dev-shm-usage",
        "--hide-scrollbars",
        "--mute-audio",
        "--user-data-dir=" + userDataDir,
        "--virtual-time-budget=60000",
        "--dump-dom",
        url
    ];

    return new Promise(function (resolve, reject) {
        let child = spawn(chromePath, args, {
            stdio: ["ignore", "pipe", "pipe"]
        });
        let stdout = "";
        let stderr = "";

        child.stdout.on("data", function (chunk) {
            stdout += chunk.toString();
        });

        child.stderr.on("data", function (chunk) {
            stderr += chunk.toString();
        });

        child.on("error", function (error) {
            fs.rmSync(userDataDir, {recursive: true, force: true});
            reject(error);
        });

        child.on("close", function (code) {
            fs.rmSync(userDataDir, {recursive: true, force: true});
            if (code !== 0) {
                reject(new Error("Chrome exited with code " + code + "\n" + stderr));
                return;
            }
            resolve({
                dom: stdout,
                stderr: stderr
            });
        });
    });
}

function decodeHtml(value) {
    return value
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
}

function parseBrowserReport(dom) {
    let statusMatch = dom.match(/data-package-smoke-status="([^"]+)"/);
    let reportMatch = dom.match(/<pre id="package-smoke-report">([\s\S]*?)<\/pre>/);
    if (!reportMatch) {
        throw new Error("Package smoke report element not found in DOM output");
    }

    return {
        status: statusMatch ? statusMatch[1] : "unknown",
        report: JSON.parse(decodeHtml(reportMatch[1]))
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

function createConsumerHtml() {
    return [
        "<!doctype html>",
        "<html>",
        "<head><meta charset=\"utf-8\"><title>Yoomount package smoke</title></head>",
        "<body data-package-smoke-status=\"pending\">",
        "<pre id=\"package-smoke-report\">{}</pre>",
        "<script src=\"/node_modules/yoomount/dist/yoomount.js\"></script>",
        "<script>",
        "(function () {",
        "  function finish(report) {",
        "    document.body.setAttribute('data-package-smoke-status', report.ok ? 'ok' : 'failed');",
        "    document.getElementById('package-smoke-report').textContent = JSON.stringify(report);",
        "  }",
        "  try {",
        "    var api = window.Yoomount;",
        "    var report = {",
        "      ok: !!api && !!api.components && !!api.bus && !!api.theme,",
        "      hasTabbedPane: !!(api && api.components && api.components.TabbedPane),",
        "      hasExternalPluginHost: !!(api && api.components && api.components.ExternalPluginHost),",
        "      hasDomBoundExternalPlugin: !!(api && api.bus && api.bus.DomBoundExternalPlugin),",
        "      hasCreateTemplateHelper: !!(api && api.theme && api.theme.createDataRoleTemplate)",
        "    };",
        "    report.ok = report.ok && report.hasTabbedPane && report.hasExternalPluginHost &&",
        "      report.hasDomBoundExternalPlugin && report.hasCreateTemplateHelper;",
        "    finish(report);",
        "  } catch (error) {",
        "    finish({ok: false, error: String(error && error.stack ? error.stack : error)});",
        "  }",
        "}());",
        "</script>",
        "</body>",
        "</html>"
    ].join("\n");
}

async function main() {
    let args = parseArgs(process.argv.slice(2));
    let repoRoot = path.resolve(__dirname, "..");
    let packageJson = require(path.join(repoRoot, "package.json"));
    let tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "yoomount-package-consumer-"));
    let packDir = path.join(tempRoot, "pack");
    let consumerDir = path.join(tempRoot, "consumer");
    let npmCacheDir = path.join(tempRoot, "npm-cache");
    let serverRef = null;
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

        let packOutput = run("npm", ["pack", "--json", "--pack-destination", packDir], {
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

        fs.writeFileSync(path.join(consumerDir, "index.html"), createConsumerHtml());
        serverRef = await createStaticServer(consumerDir);
        let browserResult = await runChrome(serverRef.origin + "/index.html", args.chromePath);
        let parsedBrowserReport = parseBrowserReport(browserResult.dom);

        if (parsedBrowserReport.status !== "ok" || parsedBrowserReport.report.ok !== true) {
            throw new Error("Browser consumer smoke failed:\n" + JSON.stringify(parsedBrowserReport.report, null, 2));
        }

        process.stdout.write(JSON.stringify({
            ok: true,
            tempRoot: args.keepTemp ? tempRoot : null,
            tarball: path.basename(tarballPath),
            entryCount: installedFiles.length,
            browser: parsedBrowserReport.report
        }, null, 2) + "\n");
    } finally {
        if (serverRef != null) {
            await new Promise(function (resolve) {
                serverRef.server.close(resolve);
            });
        }
        if (!args.keepTemp) {
            fs.rmSync(tempRoot, {recursive: true, force: true});
        }
    }
}

main().catch(function (error) {
    process.stderr.write(String(error && error.stack ? error.stack : error) + "\n");
    process.exitCode = 1;
});
