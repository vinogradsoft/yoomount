import js from "@eslint/js";
import {defineConfig, globalIgnores} from "eslint/config";
import vue from "eslint-plugin-vue";
import globals from "globals";

const runtime = ["src/**/*.js", "devtools/**/*.mjs", "site/.vitepress/theme/*.{js,vue}"];
const examples = ["examples/**/*.js", "playground/**/*.js", "smoke/**/*.js", "tests/fixtures/plugins/*.js"];
const tools = ["*.config.{js,mjs}", "scripts/*.{js,mjs}", "site/*.mjs", "site/.vitepress/*.mjs"];
const tests = ["tests/**/*.{js,mjs}"];

export default defineConfig(
    globalIgnores(["src/dev-local.js", "site/content/**", "site/.vitepress/{dist,cache,.temp}/**"]),
    {
        files: [...runtime, ...examples, ...tools, ...tests],
        extends: [js.configs.recommended],
        rules: {
            "no-unused-vars": ["error", {args: "none", caughtErrors: "none"}],
            "no-empty": ["error", {allowEmptyCatch: true}]
        }
    },
    {
        files: runtime,
        languageOptions: {globals: globals.browser}
    },
    {
        files: examples,
        languageOptions: {globals: {...globals.browser, Yoomount: "readonly"}}
    },
    {
        files: tools,
        languageOptions: {globals: globals.node}
    },
    {
        files: ["scripts/*.js", "webpack.config.js"],
        languageOptions: {sourceType: "commonjs"}
    },
    {
        files: tests,
        languageOptions: {globals: {...globals.node, ...globals.browser}}
    },
    {
        // The classic plugin loader locates the global factory by its manifest name.
        files: ["tests/fixtures/plugins/*.js"],
        ignores: ["**/*.manifest.js"],
        languageOptions: {sourceType: "script"},
        rules: {"no-unused-vars": ["error", {vars: "local", args: "none", caughtErrors: "none"}]}
    },
    {
        files: ["tests/browser/fixture.mjs"],
        rules: {"no-empty-pattern": ["error", {allowObjectPatternsAsParameters: true}]}
    },
    {
        files: ["site/.vitepress/theme/*.vue"],
        extends: [vue.configs["flat/essential"]]
    }
);
