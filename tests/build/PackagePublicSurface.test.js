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
    "README.md",
    "docs/component-architecture.md",
    "docs/component-authoring.md",
    "docs/dnd-contract.md",
    "docs/platform-runtime.md",
    "docs/template-contract.md",
    "docs/ru/north-star-roadmap.md",
    "examples/env/studio.json",
    "examples/env/starter.json",
    "examples/plugins/plug.js",
    "examples/plugins/plug.manifest.js",
    "examples/plugins/plug2.js",
    "examples/plugins/plug2.manifest.js",
    "examples/plugins/plugVis.js",
    "examples/plugins/plugVis.manifest.js",
    "examples/plugins/plugVis_1.js",
    "examples/plugins/plugVis_1.manifest.js",
    "examples/plugins/plugVis_2.js",
    "examples/plugins/plugVis_2.manifest.js"
];

const generatedDistFiles = new Set([
    "dist/yoomount.js",
    "dist/yoomount.js.LICENSE.txt",
    "dist/queue-worker.js"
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
            "./package.json": "./package.json"
        });
        expect(packageJson.sideEffects).toBe(true);
    });

    it("publishes a narrow runtime/docs/examples allowlist", () => {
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
