import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readPlatformRuntimeDocs() {
    return readFileSync(new URL("../../docs/platform-runtime.md", import.meta.url), "utf8");
}

describe("Platform runtime docs", () => {

    it("documents canonical component command metadata", () => {
        let contract = readPlatformRuntimeDocs();

        expect(contract).toContain("Контракт metadata для component commands");
        expect(contract).toContain("semantic component commands передают");
        expect(contract).toContain("`event.meta`");
        expect(contract).toMatch(/`event\.payload`\s+не является\s+fallback для таких команд/);
        expect(contract).toContain("общий bus payload");
    });

    it("does not describe placement command meta as generic payload", () => {
        let contract = readPlatformRuntimeDocs();

        expect(contract).not.toContain("Каноническая форма payload:");
        expect(contract).toMatch(/Каноническая форма command `meta` для placement\s+input/);
    });

});
