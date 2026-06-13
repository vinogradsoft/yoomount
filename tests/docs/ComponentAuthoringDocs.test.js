import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readComponentAuthoringDocs() {
    return readFileSync(new URL("../../docs/component-authoring.md", import.meta.url), "utf8");
}

describe("Component authoring docs", () => {

    it("documents the practical component author checklist", () => {
        let contract = readComponentAuthoringDocs();

        expect(contract).toContain("# Component Authoring Checklist");
        expect(contract).toContain("Статус: достаточный authoring-срез закрыт");
        expect(contract).toContain("`tests/components/ComponentAuthoringReference.test.js`");
        expect(contract).toContain("## 1. Определи полезную root-единицу");
        expect(contract).toContain("## 2. Держи состояние в model");
        expect(contract).toContain("`ComponentValueSupport`");
        expect(contract).toContain("`createSparseStateConfig(model, fields)`");
        expect(contract).toContain("`pickComponentStatePatch(state, fields)`");
        expect(contract).toContain("Минимальный рецепт для своего value-control");
        expect(contract).toContain("`SET_STATE` принимает только whitelisted поля");
        expect(contract).toContain("## 4. Request helpers идут через runtime helper");
        expect(contract).toContain("`requestRuntimeCommand()`");
        expect(contract).toContain("`requestRuntimeIntent()`");
        expect(contract).toContain("MY_PANEL_PREVIEW_VALUE");
        expect(contract).toContain("semantic: \"transient\"");
        expect(contract).toContain("## 5. Facts/events публикуй через publishRuntimeFact");
        expect(contract).toContain("`publishRuntimeFact()`");
        expect(contract).toContain("`component.getRoleTarget(role)`");
        expect(contract).toContain("### Renderer/editor context для коллекций");
        expect(contract).toContain("`getItemDescriptor()`");
        expect(contract).toContain("`getNodeDescriptor()`");
        expect(contract).toContain("`getCellDescriptor()`");
        expect(contract).toContain("`commitCell(value)`");
        expect(contract).toContain("## 7. Template roles являются контрактом разметки");
        expect(contract).toContain("`createDataRoleTemplate()`");
        expect(contract).toContain("`createRoleTemplate()`");
        expect(contract).toContain("`data-ym-role` - контракт");
        expect(contract).toContain("## 8. Composite root знает только direct children");
        expect(contract).toContain("return this.getChildByRuntimeTarget(target, \"editor\");");
        expect(contract).toContain("return this.describeChildRuntimeTarget(target, \"editor\");");
        expect(contract).toContain("## 9. DnD логика живет в Program hooks");
        expect(contract).toContain("Drop не должен вручную мутировать DOM или model");
        expect(contract).toContain("`component.getDndCapabilityDeclarations()`");
        expect(contract).toContain("`container.getDropZoneProgramNames()`");
        expect(contract).toContain("createDndTemplateDiagnostics(component)");
        expect(contract).toContain("component acceptance identity: `draggableComponent.getName()`");
        expect(contract).toContain("drop-zone program name: значение `data-dnd-dropzone`");
        expect(contract).toContain("`DropZoneProgram.getAcceptable()` сравнивается с именем компонента");
        expect(contract).toContain("`dropPayloadCondition()` / `dropPayload()`");
        expect(contract).toContain("`native:files`");
        expect(contract).toContain("## 10. Runtime identity задавай явно");
        expect(contract).toContain("`runtime.pluginId`");
        expect(contract).toContain("`runtime.instanceId`");
        expect(contract).toContain("## 11. Минимальный набор тестов для нового компонента");
        expect(contract).toContain("## 12. Чего не делать");
        expect(contract).toContain("не обходить дерево через цепочки");
        expect(contract).toContain("не строить bus envelope вручную");
    });

});
