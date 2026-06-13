import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readRepoFile(path) {
    return readFileSync(new URL("../../" + path, import.meta.url), "utf8");
}

function extractDnd2ScenarioKeys(source) {
    return Array.from(source.matchAll(/^\s*'(?<key>t10-real-dnd2-[^']+)'\s*:/gm))
        .map((match) => match.groups.key)
        .sort();
}

describe("real DnD smoke contract", () => {

    it("keeps every registered real DnD2 scenario in the acceptance contract map", () => {
        let scenariosSource = readRepoFile("smoke/scenarios.js");
        let runnerSource = readRepoFile("scripts/run-real-drag-smoke.js");

        let registeredScenarios = extractDnd2ScenarioKeys(scenariosSource);
        let contractScenarios = extractDnd2ScenarioKeys(runnerSource);

        expect(registeredScenarios.length).toBeGreaterThan(0);
        expect(contractScenarios.length).toBeGreaterThan(0);
        expect(contractScenarios).toEqual(registeredScenarios);
        expect(runnerSource).toContain("'dnd2-current': Object.keys(DND2_SCENARIO_CONTRACTS)");
    });

});
