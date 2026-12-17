import {createRequire} from "node:module";
import {describe, expect, it} from "vitest";

const require = createRequire(import.meta.url);
const packageJson = require("../../package.json");

describe("package scripts", () => {

    it("keeps the production build core-only and exposes dev/reference build explicitly", () => {
        expect(packageJson.scripts["build"]).toBe("webpack --mode production && node scripts/build-schemas.js");
        expect(packageJson.scripts["build:dev"]).toBe("webpack --mode production --env target=dev");
        expect(packageJson.scripts["dev"]).toBe("webpack serve --mode development --env target=examples");
        expect(packageJson.scripts["dev:ide"]).toContain("--env target=ide");
        expect(packageJson.scripts["smoke:package"]).toBe("node scripts/run-package-consumer-smoke.js");
    });

    it("keeps one DnD acceptance command for component and native file drag", () => {
        expect(packageJson.scripts["smoke:dnd"]).toBe("npm run smoke:drag && npm run smoke:dnd:file");
        expect(packageJson.scripts["smoke:drag"]).toBe("node scripts/run-real-drag-smoke.js --suite dnd-current");
        expect(packageJson.scripts["smoke:dnd:file"]).toBe(
            "node scripts/run-smoke.js --scenario t10-dnd-file-drop-zone-native-payload"
        );
    });
});
