import {readFileSync} from "node:fs";
import {describe, expect, it} from "vitest";

function readComponentArchitectureDocs() {
    return readFileSync(new URL("../../docs/component-architecture.md", import.meta.url), "utf8");
}

function expectDocumentedApi(contract, componentName, methodNames) {
    expect(contract).toContain("`" + componentName + "`");

    for (let i = 0; i < methodNames.length; i++) {
        expect(contract).toContain("`" + methodNames[i] + "()`");
    }
}

describe("Component architecture docs", () => {

    it("documents the component author public surface", () => {
        let contract = readComponentArchitectureDocs();

        expect(contract).toContain("### Component author public surface");
        expect(contract).toContain("descriptor snapshots with stable ids");
        expect(contract).toContain("request helpers for user/application intent");
        expect(contract).toContain("DOM service APIs");
        expect(contract).toContain("`unmountFromDom()`");
        expect(contract).toContain("`mountToDom()`");
        expect(contract).toContain("`isDomMounted()`");
        expect(contract).toContain("Executable component authoring reference");
        expect(contract).toContain("`tests/components/ComponentAuthoringReference.test.js`");
        expect(contract).toContain("`AuthorCounterModel`, `AuthorCounterPanel` and");
        expect(contract).toContain("`AuthorCounterDashboard`");
        expect(contract).toContain("`AuthorCounterDragProgram` / `AuthorCounterDropProgram`");
        expect(contract).toContain("`getRoleTarget(role)`");
        expect(contract).toContain("`createDataRoleTemplate()`");
        expect(contract).toContain("`createRoleTemplate()`");
        expect(contract).toContain("`requestRuntimeCommand(name, meta, fallback, options)`");
        expect(contract).toContain("`requestRuntimeCommandToTarget(name, target, meta, fallback, options)`");
        expect(contract).toContain("`requestRuntimeIntent()`");
        expect(contract).toContain("transient preview command");
        expect(contract).toContain("`getChildByRuntimeTarget()`");
        expect(contract).toContain("`describeChildRuntimeTarget()`");
        expect(contract).toContain("`publishRuntimeFact(name, meta, options)`");
        expect(contract).toContain("Practical author checklist: `docs/component-authoring.md`");
        expect(contract).toContain("sender/target/room/fallback pattern");
        expect(contract).toContain("renderer/editor hooks");
        expect(contract).toContain("The renderer/editor context is part of the component-author API");
        expect(contract).toContain("`getItemDescriptor()`");
        expect(contract).toContain("`getNodeDescriptor()`");
        expect(contract).toContain("`getCellDescriptor()`");
        expect(contract).toContain("`createSparseStateConfig()`");
        expect(contract).toContain("`pickComponentStatePatch()`");
        expect(contract).toContain("`normalizeComponentRangeValue()`");
        expect(contract).toContain("DnD extension hooks");
        expect(contract).toContain("`setDraggableProgram()`");
        expect(contract).toContain("`getDropZoneProgram()`");
        expect(contract).toContain("Pointer hover, native drag image, threshold and ghost");
        expect(contract).toContain("`dropPayloadCondition()` / `dropPayload()`");
        expect(contract).toContain("canonical `meta.target`");
        expect(contract).toContain("deliberately does not add `meta.target`");
        expect(contract).toContain("Direct `sender.sendMessage(create...JobMessage(...))` calls");
        expect(contract).toContain("runtime services/support objects");
        expect(contract).toContain("initialization-time template/role replacement");
        expect(contract).toContain("`Yoomount.theme.applyRuntimeThemeConfig(config)`");
        expect(contract).toContain("Do not make the caller walk `getChild()` chains");
    });

    it("documents public root API groups for useful components", () => {
        let contract = readComponentArchitectureDocs();

        expectDocumentedApi(contract, "TabbedPane", [
            "openContext",
            "selectContext",
            "closeContext",
            "moveContext",
            "setCloseMode",
            "getCloseMode",
            "isContextClosable",
            "getContextDescriptors",
            "requestSelectContext"
        ]);
        expectDocumentedApi(contract, "Palettes", [
            "getSlotDescriptors",
            "getSelectedSlotDescriptor",
            "getActivePluginBindingDescriptor",
            "requestToggleSlotSelectionById",
            "requestSetSlotHeightPx"
        ]);
        expectDocumentedApi(contract, "Instruments", [
            "getItemDescriptors",
            "getItemDescriptorByPluginRef",
            "requestExecuteItemCommand",
            "requestMoveItem"
        ]);
        expectDocumentedApi(contract, "SplitPane", [
            "getPaneDescriptors",
            "insertPane",
            "requestResizeDivider",
            "requestInsertPane"
        ]);
        expectDocumentedApi(contract, "ModalDialog", [
            "getActionDescriptors",
            "getContentDescriptors",
            "requestOpen",
            "requestTriggerAction"
        ]);
        expectDocumentedApi(contract, "List", [
            "getItemDescriptors",
            "setItemRenderer",
            "requestUpdateItem",
            "requestMoveItem"
        ]);
        expectDocumentedApi(contract, "ColorPicker", [
            "getValueDescriptor",
            "setValue",
            "requestSetValue",
            "setAlpha",
            "requestSetAlpha",
            "requestSetState",
            "setLabel",
            "requestSetLabel",
            "setDisabled",
            "requestSetDisabled"
        ]);
        expectDocumentedApi(contract, "Tree", [
            "getVisibleNodeDescriptors",
            "setNodeRenderer",
            "requestToggleNode",
            "requestUpdateNode"
        ]);
        expectDocumentedApi(contract, "Table", [
            "getColumnDescriptors",
            "getCellDescriptor",
            "setCellRenderer",
            "setCellEditor",
            "requestUpdateCell",
            "startCellEdit",
            "commitCellEdit"
        ]);
        expectDocumentedApi(contract, "HtmlSurface", [
            "setDocumentHtml",
            "getNodeDescriptorById",
            "getSelectedNodeDescriptor",
            "getSelectionDescriptor",
            "patchNodeAttributes",
            "setAllowScripts",
            "allowsScripts",
            "requestSelectNode",
            "requestClearSelection",
            "requestPatchNodeAttributes",
            "publishSelectionChanged"
        ]);
        expectDocumentedApi(contract, "HtmlSelectionInspector", [
            "setSelectionDescriptor",
            "getSelectionDescriptor",
            "getSelectedNodeDescriptor",
            "clearSelectionDescriptor",
            "setSurfaceTarget",
            "getSurfaceTarget",
            "setAttributeControls",
            "getAttributeControls",
            "requestPatchSelectedAttributeControls",
            "requestPatchSelectedNodeAttributes"
        ]);
    });

});
