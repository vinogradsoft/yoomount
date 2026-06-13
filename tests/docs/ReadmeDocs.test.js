import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readReadme() {
    return readFileSync(new URL("../../README.md", import.meta.url), "utf8");
}

describe("README", () => {

    it("documents the public package and runtime surface", () => {
        let readme = readReadme();

        expect(readme).toContain("# Yoomount");
        expect(readme).toContain("## Public Runtime Surface");
        expect(readme).toContain("`dist/yoomount.js` is the browser runtime bundle");
        expect(readme).toContain("`dist/queue-worker.js` is the default queue transport worker asset");
        expect(readme).toContain("`Yoomount.components`");
        expect(readme).toContain("`Yoomount.bus`");
        expect(readme).toContain("`Yoomount.theme`");
        expect(readme).toContain("`src/*`, `tests/*`, `smoke/*`, `scripts/*`, `docs/work/*`, `src/dev/*`");
        expect(readme).toContain("Downstream projects");
    });

    it("keeps build, package smoke and reference-code boundaries visible", () => {
        let readme = readReadme();

        expect(readme).toContain("npm run build");
        expect(readme).toContain("npm run smoke:package");
        expect(readme).toContain("npm run build:dev");
        expect(readme).toContain("npm run smoke:dnd");
        expect(readme).toContain("## Dev And Reference Code");
        expect(readme).toContain("Monaco wrappers");
        expect(readme).toContain("not platform core");
        expect(readme).toContain("framework-agnostic");
    });

    it("links the architecture docs", () => {
        let readme = readReadme();

        expect(readme).toContain("[Platform runtime](docs/platform-runtime.md)");
        expect(readme).toContain("[Component architecture](docs/component-architecture.md)");
        expect(readme).toContain("[Component authoring](docs/component-authoring.md)");
        expect(readme).toContain("[Template contract](docs/template-contract.md)");
        expect(readme).toContain("[DnD contract](docs/dnd-contract.md)");
        expect(readme).toContain("[North-star roadmap](docs/ru/north-star-roadmap.md)");
    });
});
