import fs from "node:fs";
import {defineConfig} from "vitest/config";

export default defineConfig({
    plugins: [
        {
            name: "raw-markup-assets",
            enforce: "pre",
            load(id) {
                if (id.endsWith(".html") || id.endsWith(".svg")) {
                    let source = fs.readFileSync(id, "utf8");
                    return `export default ${JSON.stringify(source)};`;
                }
                return null;
            }
        }
    ],
    test: {
        environment: "node",
        include: ["tests/**/*.test.js"],
        maxWorkers: 5,
        setupFiles: ["./tests/setup.js"],
        coverage: {
            provider: "v8",
            reporter: ["text-summary", "json-summary"],
            include: ["src/**/*.js", "devtools/**/*.mjs"],
            exclude: ["src/dev-local.js"],
            thresholds: {lines: 80, statements: 80, functions: 85, branches: 70}
        }
    }
});
