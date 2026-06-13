import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readDndContract() {
    return readFileSync(new URL("../../docs/dnd-contract.md", import.meta.url), "utf8");
}

describe("DnD contract docs", () => {

    it("documents DnD as a component-author extension surface", () => {
        let contract = readDndContract();

        expect(contract).toContain("## Связь с component author API");
        expect(contract).toContain("`setDraggableProgram()` / `getDraggableProgram()`");
        expect(contract).toContain("`setDropZoneProgram(name, program)` / `getDropZoneProgram(name)`");
        expect(contract).toContain("template markers только соединяют DOM");
        expect(contract).toContain("`dropCondition(...)` не меняет состояние");
        expect(contract).toContain("`drop(...)` применяет итоговую операцию через публичный API owner component");
        expect(contract).toContain("предпочитать `requestMove...()` над прямым `move...()`");
        expect(contract).toContain("drag engine считает drop отмененным");
        expect(contract).toContain("Не нужно решать это обходом DOM");
        expect(contract).toContain("дублированием логики `DragEngine`");
        expect(contract).toContain("## DnD capability declarations");
        expect(contract).toContain("component.getDndCapabilityDeclarations()");
        expect(contract).toContain("Container.getDropZoneProgramNames()");
        expect(contract).toContain("createDndTemplateDiagnostics(component)");
        expect(contract).toContain("## Identity terminology");
        expect(contract).toContain("component acceptance identity: `draggableComponent.getName()`");
        expect(contract).toContain("draggable program name: `DraggableProgram.getName()`");
        expect(contract).toContain("template drag handle marker: `data-dnd-draghandle`");
        expect(contract).toContain("`PalettesDropZone.getAcceptable()` должен");
    });

    it("keeps DnD separated from bus/replay pointer noise", () => {
        let contract = readDndContract();

        expect(contract).toContain("Pointer-события `dragover`, hover, enter/leave");
        expect(contract).toContain("Это interaction noise.");
        expect(contract).toContain("Итоговое действие после `drop` может стать semantic command/message");
        expect(contract).toContain("не идут через");
        expect(contract).toContain("worker/bus/replay");
        expect(contract).toContain("semantic commands");
    });

    it("documents role/index/ghost guarantees for author programs", () => {
        let contract = readDndContract();

        expect(contract).toContain("`data-dnd-dropzone=\"items\"` выбирает program");
        expect(contract).toContain("`data-dnd-role=\"items\"` задает component child role");
        expect(contract).toContain("drag стартует только из этих");
        expect(contract).toContain("декор внутри handle тоже считается частью handle");
        expect(contract).toContain("drop-zone marker должен объявлять `data-dnd-role`");
        expect(contract).toContain("`createGhost(draggableComponent)` возвращает объект");
        expect(contract).toContain("Движок делает ghost pointer-inert");
        expect(contract).toContain("удаляет все `Element` values текущего");
        expect(contract).toContain("`newIndex` нормализован движком");
        expect(contract).toContain("component-model индекс");
        expect(contract).toContain("DOM decorations, whitespace, pseudo-elements");
    });

    it("documents native file payload boundaries", () => {
        let contract = readDndContract();

        expect(contract).toContain("## Native file payloads");
        expect(contract).toContain("`native:files`");
        expect(contract).toContain("Raw `File` objects остаются локальными");
        expect(contract).toContain("`dropPayloadCondition(...)` может быть оптимистичным");
        expect(contract).toContain("Built-in `FileDropZone`");
        expect(contract).toContain("`npm run smoke:dnd` является acceptance-входом");
        expect(contract).toContain("`npm run smoke:dnd:file`");
    });

    it("documents author recipes for common DnD components", () => {
        let contract = readDndContract();

        expect(contract).toContain("## Author recipes");
        expect(contract).toContain("### Component sorting");
        expect(contract).toContain("class TaskCardDragProgram extends DraggableProgram");
        expect(contract).toContain("return toList.requestMoveTask(card.getTaskId(), newIndex, newRole)");
        expect(contract).toContain("### Native text/html export");
        expect(contract).toContain("usesPlatformGhost()");
        expect(contract).toContain("return [\"text/html\", \"text/plain\"]");
        expect(contract).toContain("### Native files");
        expect(contract).toContain("return [\"native:files\"]");
        expect(contract).toContain("### Workspace split");
        expect(contract).toContain("### Template diagnostics");
        expect(contract).toContain("DND_DRAGHANDLE_WITHOUT_DRAGGABLE_MARKER");
    });

    it("documents DockArea as the side item DnD owner", () => {
        let contract = readDndContract();

        expect(contract).toContain("## DockArea side item DnD");
        expect(contract).toContain("`Frame.left` и `Frame.right` не являются DnD-зонами");
        expect(contract).toContain("first insert в пустой `DockArea` идет в индекс `0`");
        expect(contract).toContain("setDockItemMovable(false)");
        expect(contract).toContain("horizontal first insert в пустые left/right `DockArea` drop-lanes");
        expect(contract).not.toContain("vertical reorder/transfer side panels");
    });

    it("documents workspace split sizing locality", () => {
        let contract = readDndContract();

        expect(contract).toContain("## TabbedPane workspace split DnD");
        expect(contract).toContain("Pane id локален внутри конкретного `SplitPane`");
        expect(contract).toContain("менять размеры только direct panes");
        expect(contract).toContain("непосредственно содержит исходный `TabbedPane`");
        expect(contract).toContain("не должен менять размеры внешних sibling panes");
        expect(contract).toContain("nested workspace split size locality");
        expect(contract).toContain("t10-real-dnd2-tab-nested-workspace-split-size-collision-fixture");
    });

});
