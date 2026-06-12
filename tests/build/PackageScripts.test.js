import {createRequire} from "node:module";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const packageJson = require("../../package.json");

describe("package scripts", () => {

    it("keeps one DnD acceptance command for component and native file drag", () => {
        expect(packageJson.scripts["smoke:dnd"]).toBe("npm run smoke:drag && npm run smoke:dnd:file");
        expect(packageJson.scripts["smoke:drag"]).toBe("node scripts/run-real-drag-smoke.js --suite dnd2-current");
        expect(packageJson.scripts["smoke:dnd:file"]).toBe(
            "node scripts/run-smoke.js --scenario t10-dnd2-file-drop-zone-native-payload"
        );
    });
});
