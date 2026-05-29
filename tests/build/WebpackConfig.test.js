import {createRequire} from "node:module";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const createWebpackConfig = require("../../webpack.config.js");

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

});
