const {chromium} = require("@playwright/test");
const {startTestServer} = require("./serve-preview.mjs");

// A virtual-time DOM dump can finish before a real Worker delivers its response.
// Wait for the page's terminal status and read the report in the same task.
async function runBrowserChecks({chromePath, consumerDir}, urls) {
    const {server, origin} = await startTestServer(consumerDir);
    const checks = {};
    let browser;
    try {
        browser = await chromium.launch(chromePath ? {executablePath: chromePath} : {channel: "chrome"});
        const key = consumerDir ? "package-smoke" : "smoke";
        for (const [name, url] of Object.entries(urls)) {
            const page = await browser.newPage();
            const errors = [];
            page.on("pageerror", error => errors.push(error.message));
            try {
                await page.goto(origin + url);
                const handle = await page.waitForFunction(
                    prefix => {
                        const {document} = globalThis;
                        const status = document.body.getAttribute("data-" + prefix + "-status");
                        if (!status || status === "pending") return false;
                        return {status, report: JSON.parse(document.getElementById(prefix + "-report").textContent)};
                    },
                    key,
                    {timeout: 90000}
                );
                const {status, report} = await handle.jsonValue();
                if (status !== "ok" || report.ok !== true || errors.length) {
                    throw new Error(JSON.stringify(report, null, 2));
                }
                checks[name] = report;
            } catch (error) {
                throw new Error([url + " failed", ...errors, error.message].join("\n"), {cause: error});
            } finally {
                await page.close();
            }
        }
        return checks;
    } finally {
        server.closeAllConnections();
        server.close();
        await browser?.close();
    }
}

module.exports = {runBrowserChecks};
