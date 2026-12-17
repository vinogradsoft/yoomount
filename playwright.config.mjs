import {defineConfig} from "@playwright/test";

export default defineConfig({
    testDir: "./tests/browser",
    testMatch: "**/*.spec.mjs",
    forbidOnly: Boolean(process.env.CI),
    workers: 3,
    reporter: "list",
    use: {
        viewport: {width: 1280, height: 880},
        trace: "retain-on-failure"
    },
    projects: ["chromium", "firefox", "webkit"].map(browserName => ({
        name: browserName,
        use: {browserName}
    }))
});
