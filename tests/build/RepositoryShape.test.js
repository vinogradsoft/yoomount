import {execFileSync} from "node:child_process";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {describe, expect, it} from "vitest";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function runGit(args) {
    return execFileSync("git", args, {
        cwd: repoRoot,
        encoding: "utf8"
    });
}

function listTrackedFiles() {
    return runGit(["ls-files"])
        .split(/\r?\n/)
        .filter(Boolean);
}

function listExecutableTrackedFiles() {
    return runGit(["ls-files", "-s"])
        .split(/\r?\n/)
        .filter((line) => line.startsWith("100755 "))
        .map((line) => line.split(/\t/)[1])
        .filter(Boolean);
}

function isLocalOnlyPath(filePath) {
    return filePath === "dist" ||
        filePath.startsWith("dist/") ||
        filePath === "docs/work" ||
        filePath.startsWith("docs/work/") ||
        filePath === "index.html" ||
        filePath === "src/dev-local.js" ||
        filePath === "node_modules" ||
        filePath.startsWith("node_modules/") ||
        filePath === "coverage" ||
        filePath.startsWith("coverage/") ||
        filePath.endsWith(".tgz") ||
        filePath.endsWith(".mp4") ||
        (filePath.endsWith(".png") && !filePath.startsWith("docs/assets/"));
}

describe("repository shape", () => {
    it("keeps tracked source files non-executable by default", () => {
        expect(listExecutableTrackedFiles()).toEqual([]);
    });

    it("keeps local demo/build artifacts out of git", () => {
        expect(listTrackedFiles().filter(isLocalOnlyPath)).toEqual([]);
    });
});
