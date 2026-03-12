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
        setupFiles: ["./tests/setup.js"],
        coverage: {
            provider: "v8",
            reporter: ["text", "json-summary"],
            exclude: [
                "dist/**",
                "smoke/**",
                "tests/**"
            ]
        }
    }
});
