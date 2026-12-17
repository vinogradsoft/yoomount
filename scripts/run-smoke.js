const {parseArgs} = require("node:util");
const {runBrowserChecks} = require("./browser-smoke.js");

async function main() {
    const {values} = parseArgs({
        options: {
            chrome: {type: "string", default: process.env.CHROME_BIN},
            suite: {type: "string"},
            scenario: {type: "string"},
            examples: {type: "boolean"},
            ide: {type: "boolean"}
        }
    });
    const query = new URLSearchParams();
    if (values.ide) query.set("ide", "");
    if (values.scenario) query.set("scenario", values.scenario);
    else if (values.suite) query.set("suite", values.suite);
    const file = values.examples || values.ide ? "examples" : "runner";
    const url = "/smoke/" + file + ".html" + (query.size ? "?" + query : "");
    const {result} = await runBrowserChecks({chromePath: values.chrome}, {result: url});
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
