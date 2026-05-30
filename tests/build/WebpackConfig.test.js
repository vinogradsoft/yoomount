import {createRequire} from "node:module";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const createWebpackConfig = require("../../webpack.config.js");
const packageJson = require("../../package.json");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function createProductionConfig() {
    return createWebpackConfig({}, {
        mode: "production"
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

describe("webpack config", () => {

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

    it("keeps Monaco as a dev reference plugin outside the platform core", () => {
        let config = createProductionConfig();
        let yoomountImports = collectEntryImports({
            yoomount: config.entry.yoomount
        });
        let sourceFiles = collectJavaScriptFiles(path.join(repoRoot, "src"));
        let devMonacoPrefix = path.join(repoRoot, "src", "dev", "monaco") + path.sep;
        let platformFiles = sourceFiles.filter((filePath) => !filePath.startsWith(devMonacoPrefix));
        let platformMonacoImports = platformFiles
            .filter((filePath) => fs.readFileSync(filePath, "utf8").includes("monaco-editor"))
            .map(toRepositoryPath);

        expect(packageJson.dependencies["monaco-editor"]).toBeUndefined();
        expect(packageJson.devDependencies["monaco-editor"]).toEqual(expect.any(String));
        expect(yoomountImports).toEqual(["./src/Yoomount.js"]);
        expect(config.entry["dev-monaco-plugin"]).toBe("./src/dev/monaco/MonacoMarkdownPlugin.js");
        expect(platformMonacoImports).toEqual([]);
    });

});
