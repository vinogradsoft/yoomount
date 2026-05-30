import {readdirSync, readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

const COMPONENTS_DIR = new URL("../../src/components/", import.meta.url);

const ALLOWED_MANUAL_RUNTIME_MESSAGING_FILES = new Set([
    "Component.js",
    "ComponentRuntimePolicySupport.js",
    "EditorUndoRuntime.js",
    "FreeCommandCommunicator.js",
    "PlanningPlugin.js",
    "PluginPlacementCommunicator.js",
    "PluginRuntimeSupport.js",
    "TaskRuntime.js"
]);

function listComponentSourceFiles() {
    return readdirSync(COMPONENTS_DIR, {withFileTypes: true})
        .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
        .map((entry) => entry.name)
        .sort();
}

function readsManualJobMessageSend(source) {
    return /(?:this\.)?sender\.sendMessage\s*\(\s*create[A-Za-z0-9_]*JobMessage/.test(source);
}

describe("Component runtime messaging surface", () => {

    it("keeps root components on shared runtime message helpers", () => {
        let offenders = [];
        let files = listComponentSourceFiles();

        for (let i = 0; i < files.length; i++) {
            let fileName = files[i];
            let source = readFileSync(new URL(fileName, COMPONENTS_DIR), "utf8");
            if (!ALLOWED_MANUAL_RUNTIME_MESSAGING_FILES.has(fileName)
                && readsManualJobMessageSend(source)) {
                offenders.push(fileName);
            }
        }

        expect(offenders).toEqual([]);
    });

    it("keeps the manual runtime messaging allowlist explicit", () => {
        let files = new Set(listComponentSourceFiles());
        let missing = Array.from(ALLOWED_MANUAL_RUNTIME_MESSAGING_FILES)
            .filter((fileName) => !files.has(fileName));

        expect(missing).toEqual([]);
    });

});
