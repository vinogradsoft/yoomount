import {createRequire} from "node:module";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const createWebpackConfig = require("../../webpack.config.js");
const packageJson = require("../../package.json");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const referenceOnlyDependencies = [
    "monaco-editor",
    "react",
    "react-dom",
    "@xyflow/react"
];
const localDevEntryPath = path.join(repoRoot, "src/dev-local.js");

function createProductionConfig(env = {}) {
    const config = createWebpackConfig(env, {mode: "production"});
    return Array.isArray(config) ? config[0] : config;
}

function createDevelopmentConfig(env = {}) {
    return createWebpackConfig(env, {
        mode: "development"
    });
}

function collectModuleRules(config) {
    return config != null &&
    config.module != null &&
    Array.isArray(config.module.rules)
        ? config.module.rules
        : [];
}

function collectEntryImports(entry) {
    if (entry == null || typeof entry !== "object") {
        return [];
    }

    let imports = [];
    for (let value of Object.values(entry)) {
        if (typeof value === "string") {
            imports.push(value);
        } else if (Array.isArray(value)) {
            imports.push(...value.filter((item) => typeof item === "string"));
        } else if (value != null && typeof value === "object") {
            if (typeof value.import === "string") {
                imports.push(value.import);
            } else if (Array.isArray(value.import)) {
                imports.push(...value.import.filter((item) => typeof item === "string"));
            }
        }
    }
    return imports;
}

function collectEntryImportsByName(entry) {
    let result = {};
    if (entry == null || typeof entry !== "object") {
        return result;
    }

    for (let [entryName, value] of Object.entries(entry)) {
        result[entryName] = collectEntryImports({
            [entryName]: value
        });
    }
    return result;
}

function collectJavaScriptFiles(dir) {
    let entries = fs.readdirSync(dir, {
        withFileTypes: true
    });
    let files = [];

    for (let entry of entries) {
        let fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            files.push(...collectJavaScriptFiles(fullPath));
        } else if (entry.isFile() && entry.name.endsWith(".js")) {
            files.push(fullPath);
        }
    }

    return files;
}

function toRepositoryPath(filePath) {
    return path.relative(repoRoot, filePath).split(path.sep).join("/");
}

function isPlatformCoreSourceFile(filePath) {
    let repositoryPath = toRepositoryPath(filePath);
    return repositoryPath.startsWith("src/") &&
        repositoryPath !== "src/dev-local.js";
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createsDependencyImportPattern(dependencyName) {
    let escaped = escapeRegExp(dependencyName);
    return new RegExp(
        [
            "from\\s+[\"']" + escaped + "(?:/[^\"']*)?[\"']",
            "import\\s+[\"']" + escaped + "(?:/[^\"']*)?[\"']",
            "require\\(\\s*[\"']" + escaped + "(?:/[^\"']*)?[\"']\\s*\\)"
        ].join("|")
    );
}

function collectCoreDependencyImports(sourceFiles, dependencyName) {
    let pattern = createsDependencyImportPattern(dependencyName);
    return sourceFiles
        .filter(isPlatformCoreSourceFile)
        .filter((filePath) => pattern.test(fs.readFileSync(filePath, "utf8")))
        .map(toRepositoryPath);
}

function isDevReferenceEntryImport(importPath) {
    return importPath === "./src/dev-local.js" ||
        importPath.startsWith("./playground/");
}

describe("webpack config", () => {

    it("builds a native module next to the classic script without clearing the other artifacts", () => {
        const [browser, esm] = createWebpackConfig({}, {mode: "production"});
        expect(browser.entry.yoomount.library).toEqual({type: "window", name: "Yoomount"});
        expect(esm.dependencies).toEqual([browser.name]);
        expect(esm.entry).toBe(browser.entry.yoomount.import);
        expect(esm.output).toMatchObject({
            path: browser.output.path, module: true, filename: "yoomount.mjs", library: {type: "module"}
        });
        expect(esm.output.clean).not.toBe(true);
    });

    it("builds platform core entries by default and reference entries only on dev target", () => {
        let coreConfig = createProductionConfig();
        let devConfig = createProductionConfig({target: "dev"});
        let devServerConfig = createDevelopmentConfig({target: "dev"});

        expect(Object.keys(coreConfig.entry).sort()).toEqual([
            "queue-worker",
            "yoomount"
        ]);
        expect(collectEntryImportsByName(coreConfig.entry)).toEqual({
            yoomount: ["./src/Yoomount.js"],
            "queue-worker": ["./src/workers/QueueTransportWorker.js"]
        });
        expect(coreConfig.output.clean).toBe(true);

        if (fs.existsSync(localDevEntryPath)) {
            expect(devConfig.entry["dev-local"]).toBe("./src/dev-local.js");
            expect(devServerConfig.entry["dev-local"]).toBe("./src/dev-local.js");
        } else {
            expect(devConfig.entry["dev-local"]).toBeUndefined();
            expect(devServerConfig.entry["dev-local"]).toBeUndefined();
        }
        expect(devConfig.entry["dev-monaco-plugin"]).toBe("./playground/monaco/MonacoMarkdownPlugin.js");
        expect(devServerConfig.entry["dev-monaco-plugin"]).toBe("./playground/monaco/MonacoMarkdownPlugin.js");
    });

    it("keeps the example gallery independent of the optional IDE integration", () => {
        const examples = createDevelopmentConfig({target: "examples"});
        const ide = createDevelopmentConfig({target: "ide"});
        expect(Object.keys(examples.entry).sort()).toEqual(["queue-worker", "yoomount"]);
        expect(ide.entry["dev-monaco-plugin"]).toBe("./playground/monaco/MonacoMarkdownPlugin.js");
        expect(ide.entry["dev-local"]).toBeUndefined();
        for (const config of [ide, examples]) {
            expect(config.devServer.host).toBe("127.0.0.1");
            expect(config.devServer.port).toBe(0);
        }
    });

    it("does not build the legacy extracted app stylesheet", () => {
        let config = createProductionConfig();
        let cssRules = collectModuleRules(config).filter((rule) => String(rule.test).includes("css"));
        let cssExtractionPlugins = Array.isArray(config.plugins)
            ? config.plugins.filter((plugin) => plugin != null && /CssExtract/i.test(plugin.constructor.name))
            : [];
        let stylesheetEntries = collectEntryImports(config.entry)
            .filter((entryImport) => /\.css$/i.test(entryImport));

        expect(cssRules).toEqual([expect.objectContaining({
            use: ["style-loader", "css-loader"]
        })]);
        expect(cssExtractionPlugins).toEqual([]);
        expect(stylesheetEntries).toEqual([]);
    });

    it("keeps framework reference dependencies outside the platform core", () => {
        let config = createProductionConfig();
        let yoomountImports = collectEntryImports({
            yoomount: config.entry.yoomount
        });
        let sourceFiles = collectJavaScriptFiles(path.join(repoRoot, "src"));

        for (let dependencyName of referenceOnlyDependencies) {
            expect(packageJson.dependencies?.[dependencyName]).toBeUndefined();
            expect(collectCoreDependencyImports(sourceFiles, dependencyName)).toEqual([]);
        }

        expect(packageJson.devDependencies["monaco-editor"]).toEqual(expect.any(String));
        expect(yoomountImports).toEqual(["./src/Yoomount.js"]);
        expect(config.entry["dev-monaco-plugin"]).toBeUndefined();
    });

    it("keeps dev and framework reference entries out of core bundles", () => {
        let configs = [
            createProductionConfig(),
            createProductionConfig({target: "dev"})
        ];
        let invalidEntries = [];

        for (let config of configs) {
            let importsByEntry = collectEntryImportsByName(config.entry);
            for (let [entryName, imports] of Object.entries(importsByEntry)) {
                let hasDevReferenceImport = imports.some(isDevReferenceEntryImport);
                if (hasDevReferenceImport && !entryName.startsWith("dev-")) {
                    invalidEntries.push({
                        entryName,
                        imports
                    });
                }
                if (!entryName.startsWith("dev-")) {
                    let devImports = imports.filter(isDevReferenceEntryImport);
                    if (devImports.length > 0) {
                        invalidEntries.push({
                            entryName,
                            imports: devImports
                        });
                    }
                }
            }
        }

        expect(invalidEntries).toEqual([]);
    });

});
