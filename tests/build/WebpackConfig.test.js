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

describe("webpack config", () => {

    it("does not build the legacy extracted app stylesheet", () => {
        let config = createProductionConfig();
        let cssRules = collectModuleRules(config).filter((rule) => String(rule.test).includes("css"));
        let cssExtractionPlugins = Array.isArray(config.plugins)
            ? config.plugins.filter((plugin) => plugin != null && /CssExtract/i.test(plugin.constructor.name))
            : [];

        expect(cssRules).toEqual([]);
        expect(cssExtractionPlugins).toEqual([]);
    });

});
