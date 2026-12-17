import {createRequire} from "node:module";
import {existsSync} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const packageJson = require("../../package.json");
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const expectedPublishedFiles = [
    "dist/yoomount.js",
    "dist/yoomount.js.LICENSE.txt",
    "dist/queue-worker.js",
    "dist/yoomount.css",
    "README.md",
    "LICENSE"
];

const generatedDistFiles = new Set([
    "dist/yoomount.js",
    "dist/yoomount.js.LICENSE.txt",
    "dist/queue-worker.js",
    "dist/yoomount.css"
]);

function toRepositoryPath(value) {
    return value.replace(/\\/g, "/").replace(/^\.?\//, "");
}

function isForbiddenPublishedPath(value) {
    let repositoryPath = toRepositoryPath(value);
    return repositoryPath === "src" ||
        repositoryPath.startsWith("src/") ||
        repositoryPath === "tests" ||
        repositoryPath.startsWith("tests/") ||
        repositoryPath === "smoke" ||
        repositoryPath.startsWith("smoke/") ||
        repositoryPath === "scripts" ||
        repositoryPath.startsWith("scripts/") ||
        repositoryPath === "docs" ||
        repositoryPath === "docs/work" ||
        repositoryPath.startsWith("docs/work/") ||
        repositoryPath === "dist" ||
        repositoryPath.startsWith("dist/dev-") ||
        repositoryPath.startsWith("dist/assets/") ||
        repositoryPath.endsWith(".map");
}

describe("package public surface", () => {

    it("exposes only the browser runtime bundle as package entrypoint", () => {
        expect(packageJson.main).toBe("dist/yoomount.js");
        expect(packageJson.browser).toBe("dist/yoomount.js");
        expect(packageJson.exports).toEqual({
            ".": {
                browser: "./dist/yoomount.js",
                default: "./dist/yoomount.js"
            },
            "./package.json": "./package.json",
            "./yoomount.css": "./dist/yoomount.css",
            "./queue-worker.js": "./dist/queue-worker.js"
        });
        expect(packageJson.sideEffects).toBe(true);
    });

    it("publishes the runtime, styles, worker, readme and license", () => {
        expect(packageJson.files).toEqual(expectedPublishedFiles);
        expect(packageJson.files.filter(isForbiddenPublishedPath)).toEqual([]);
        expect(packageJson.files).not.toContain("src/public/components.js");
        expect(packageJson.files).not.toContain("docs/work/");
    });

    it("keeps every non-generated published file present in the source tree", () => {
        let missingFiles = packageJson.files
            .filter((entry) => !generatedDistFiles.has(entry))
            .filter((entry) => !existsSync(path.join(repoRoot, entry)));

        expect(missingFiles).toEqual([]);
    });
});
