import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readPlatformRuntimeDocs() {
    return readFileSync(new URL("../../docs/platform-runtime.md", import.meta.url), "utf8");
}

describe("Platform runtime docs", () => {

    it("documents canonical component command metadata", () => {
        let contract = readPlatformRuntimeDocs();

        expect(contract).toContain("Контракт metadata для component commands");
        expect(contract).toContain("component authoring API считать достаточным");
        expect(contract).toContain("semantic component commands передают");
        expect(contract).toContain("`event.meta`");
        expect(contract).toContain("`npm run smoke:value`");
        expect(contract).toContain("`SLIDER_SET_STATE`, `COLOR_PICKER_SET_STATE` и");
        expect(contract).toMatch(/`event\.payload`\s+не является\s+fallback для таких команд/);
        expect(contract).toContain("общий bus payload");
    });

    it("does not describe placement command meta as generic payload", () => {
        let contract = readPlatformRuntimeDocs();

        expect(contract).not.toContain("Каноническая форма payload:");
        expect(contract).toMatch(/Каноническая форма command `meta` для placement\s+input/);
    });

    it("documents the external wrapper authoring contract", () => {
        let contract = readPlatformRuntimeDocs();

        expect(contract).toContain("### Author-facing wrapper contract");
        expect(contract).toContain("наследовать `Yoomount.bus.DomBoundExternalPlugin`");
        expect(contract).toContain("`getTransportMessageDescriptors().accept`");
        expect(contract).toContain("`getTransportMessageDescriptors().publish`");
        expect(contract).toContain("`getTransportHandlers().accept`");
        expect(contract).toContain("`onMount(element, context)`");
        expect(contract).toContain("`onUnmount(element, context)`");
        expect(contract).toContain("`onLayout(element, context)`");
        expect(contract).toContain("`getOwnerContextValue(name, fallbackValue)`");
        expect(contract).toContain("`getMessageMetaValue(event, name)`");
        expect(contract).toContain("`publishOwnerContextFact(name, extra)`");
        expect(contract).toContain("`selectedNodeId`");
        expect(contract).toContain("`viewportId`");
        expect(contract).toContain("`sendCommandTo(target, name, extra)`");
        expect(contract).toContain("`createDataRoleTemplate`");
        expect(contract).toContain("`publish` descriptor с `family: \"command\"`");
        expect(contract).toContain("не создает fan-out route");
        expect(contract).toContain("`npm run smoke:external`");
        expect(contract).toContain("`npm run smoke:markdown`");
        expect(contract).toContain("desktop markdown/Monaco reference-срез считать baseline");
        expect(contract).toContain("multi-instance routing");
        expect(contract).toContain("`TabbedPane -> EditorShell -> ExternalPluginHost -> Monaco wrapper`");
        expect(contract).toContain("Не использовать в wrapper-е");
        expect(contract).toContain("обход component parent tree");
        expect(contract).toContain("`event.payload` как fallback");
        expect(contract).toMatch(/конкретный framework остается\s+внутри external plugin bundle/);
        expect(contract).toContain("Reference-only UI/runtime dependencies");
        expect(contract).toContain("React, ReactDOM, Monaco and");
        expect(contract).toContain("`yoomount` core entry and non-dev `src` modules stay framework-agnostic");
        expect(contract).toContain("named with the `dev-` prefix");
        expect(contract).toContain("`npm run build` builds the reusable platform core only");
        expect(contract).toContain("`npm run build:dev` builds the platform plus explicit dev/reference entries");
        expect(contract).toContain("`npm run dev` serves the same dev/reference target");
        expect(contract).toContain("Public package surface is intentionally narrow");
        expect(contract).toContain("package entrypoints (`main`, `browser`, `exports[\".\"]`) point only to");
        expect(contract).toContain("source modules under `src/`, tests, smoke runners, scripts");
        expect(contract).toContain("`package.json.files` is an explicit allowlist");
        expect(contract).toContain("`npm run smoke:package` runs a real downstream install check");
        expect(contract).toContain("loads `dist/yoomount.js` in");
        expect(contract).toContain("default `recordableFamilies`");
        expect(contract).toContain("opt-in fact/event");
    });

    it("documents the live runtime room map debug surface", () => {
        let contract = readPlatformRuntimeDocs();

        expect(contract).toContain("`__CH_BOOTSTRAP_DEBUG__.runtime.getRoomMap()`");
        expect(contract).toContain("Это live snapshot, а не чтение");
        expect(contract).toContain("component instances, runtime");
        expect(contract).toContain("deferred/surrogate endpoints");
        expect(contract).toContain("external host handoff");
        expect(contract).toContain("`acceptDeclarations`");
        expect(contract).toContain("`ownerPublishDeclarations`");
        expect(contract).toContain("`publish.command` не создает route");
        expect(contract).toContain("`getComponentTree()`");
        expect(contract).toContain("`getComponentTreeRows()`");
        expect(contract).toContain("`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getComponentTreeRows())`");
        expect(contract).toContain("`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getRoomMapRows())`");
        expect(contract).toContain("`__CH_BOOTSTRAP_DEBUG__.runtime.getDndTemplateDiagnostics()`");
        expect(contract).toContain("`getDndTemplateDiagnosticsRows()`");
        expect(contract).toContain("`console.table(__CH_BOOTSTRAP_DEBUG__.runtime.getDndTemplateDiagnosticsRows())`");
    });

});
