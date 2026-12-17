// @vitest-environment jsdom

import {readFileSync} from "node:fs";
import {beforeAll, describe, expect, it, vi} from "vitest";
import {normalizeRuntimeThemeConfig} from "../../src/bootstrap/RuntimeThemeConfig.js";
import {STUDIO_THEME_TEMPLATE_DESCRIPTORS} from "../../src/themes/studio/templateDescriptors.js";
import {createComponentTemplateCases} from "../support/componentTemplateContract.js";

let Frame;
let ColorPicker;
let DockArea;
let ExternalPluginHost;
let FileDropZone;
let HtmlSnippet;
let HtmlSelectionInspector;
let HtmlSurface;
let HorizontalDndItem;
let HorizontalDndStrip;
let IconButton;
let Instruments;
let List;
let ModalDialog;
let MenuBar;
let MenuBarItem;
let MenuItem;
let Palettes;
let PopUpMenu;
let ProgressBar;
let Slot;
let Slider;
let SplitPane;
let Tab;
let TabbedPane;
let TabContainer;
let Table;
let Tool;
let TopBar;
let Tree;
let ThemeManager;

beforeAll(async () => {
    vi.resetModules();
    vi.doUnmock("../../src/components/ui/TabUI.js");
    vi.doUnmock("../../src/components/ui/TabContainerUI.js");

    ({default: ExternalPluginHost} = await import("../../src/components/ExternalPluginHost.js"));
    ({default: ColorPicker} = await import("../../src/components/ColorPicker.js"));
    ({default: DockArea} = await import("../../src/components/DockArea.js"));
    ({default: FileDropZone} = await import("../../src/components/FileDropZone.js"));
    ({default: HtmlSnippet} = await import("../../src/components/HtmlSnippet.js"));
    ({default: Frame} = await import("../../src/components/Frame.js"));
    ({default: HtmlSelectionInspector} = await import("../../src/components/HtmlSelectionInspector.js"));
    ({default: HtmlSurface} = await import("../../src/components/HtmlSurface.js"));
    ({default: HorizontalDndItem} = await import("../../src/components/HorizontalDndItem.js"));
    ({default: HorizontalDndStrip} = await import("../../src/components/HorizontalDndStrip.js"));
    ({default: IconButton} = await import("../../src/components/IconButton.js"));
    ({default: Instruments} = await import("../../src/components/Instruments.js"));
    ({default: List} = await import("../../src/components/List.js"));
    ({default: ModalDialog} = await import("../../src/components/ModalDialog.js"));
    ({default: MenuBar} = await import("../../src/components/MenuBar.js"));
    ({default: MenuBarItem} = await import("../../src/components/MenuBarItem.js"));
    ({default: MenuItem} = await import("../../src/components/MenuItem.js"));
    ({default: Palettes} = await import("../../src/components/Palettes.js"));
    ({default: PopUpMenu} = await import("../../src/components/PopUpMenu.js"));
    ({default: ProgressBar} = await import("../../src/components/ProgressBar.js"));
    ({default: Slot} = await import("../../src/components/Slot.js"));
    ({default: Slider} = await import("../../src/components/Slider.js"));
    ({default: SplitPane} = await import("../../src/components/SplitPane.js"));
    ({default: Tab} = await import("../../src/components/Tab.js"));
    ({default: TabbedPane} = await import("../../src/components/TabbedPane.js"));
    ({default: TabContainer} = await import("../../src/components/TabContainer.js"));
    ({default: Table} = await import("../../src/components/Table.js"));
    ({default: Tool} = await import("../../src/components/Tool.js"));
    ({default: TopBar} = await import("../../src/components/TopBar.js"));
    ({default: Tree} = await import("../../src/components/Tree.js"));
    ({default: ThemeManager} = await import("../../src/components/ui/ThemeManager.js"));
});

function getRoot(component) {
    let html = component != null && typeof component.getHtml === "function"
        ? component.getHtml()
        : null;
    let element = html != null && typeof html.get === "function"
        ? html.get()
        : null;
    expect(element).toBeInstanceOf(Element);
    return element;
}

function getRoleElement(root, role) {
    let selector = '[data-ym-role="' + role + '"]';
    if (root.matches(selector)) {
        return root;
    }
    return root.querySelector(selector);
}

function expectRoles(root, roles) {
    for (let i = 0; i < roles.length; i++) {
        expect(getRoleElement(root, roles[i]), roles[i]).toBeInstanceOf(Element);
    }
}

function createTemplateCases() {
    return createComponentTemplateCases({
        ExternalPluginHost,
        FileDropZone,
        ColorPicker,
        DockArea,
        HtmlSnippet,
        Frame,
        HtmlSelectionInspector,
        HtmlSurface,
        HorizontalDndItem,
        HorizontalDndStrip,
        IconButton,
        Instruments,
        List,
        ModalDialog,
        MenuBar,
        MenuBarItem,
        MenuItem,
        Palettes,
        PopUpMenu,
        ProgressBar,
        Slot,
        Slider,
        SplitPane,
        Tab,
        TabbedPane,
        TabContainer,
        Table,
        Tool,
        TopBar,
        Tree
    });
}

function withStudioTheme(callback) {
    let themeManager = ThemeManager.getInstance();
    let previousTheme = themeManager.getTheme();
    let themeConfig = normalizeRuntimeThemeConfig({
        theme: {
            templatePack: "studio"
        }
    });

    try {
        themeManager.setTheme({
            templates: themeConfig.templates
        });
        callback();
    } finally {
        themeManager.setTheme(previousTheme);
    }
}

function getStudioThemeStyle() {
    return readFileSync("src/themes/studio/style.css", "utf8");
}

describe("Studio theme contract", () => {

    it("covers the platform component template inventory", () => {
        let expectedTypeNames = createTemplateCases().map((entry) => entry.typeName).sort();
        let descriptorNames = Object.keys(STUDIO_THEME_TEMPLATE_DESCRIPTORS).sort();
        let normalizedNames = Object.keys(normalizeRuntimeThemeConfig({
            theme: {
                templatePack: "studio"
            }
        }).templates).sort();
        let expectedExtraDescriptors = ["BasicButton"];

        expect(expectedTypeNames.filter((name) => descriptorNames.indexOf(name) === -1)).toEqual([]);
        expect(expectedTypeNames.filter((name) => normalizedNames.indexOf(name) === -1)).toEqual([]);
        expect(descriptorNames.filter((name) => expectedTypeNames.indexOf(name) === -1)).toEqual(expectedExtraDescriptors);
        expect(normalizedNames.filter((name) => expectedTypeNames.indexOf(name) === -1)).toEqual(expectedExtraDescriptors);
    });

    it("keeps required runtime roles on studio templates", () => {
        withStudioTheme(() => {
            let cases = createTemplateCases();

            for (let i = 0; i < cases.length; i++) {
                expectRoles(getRoot(cases[i].create()), cases[i].roles);
            }
        });
    });

    it("uses a studio template for external plugin hosts", () => {
        withStudioTheme(() => {
            let root = getRoot(new ExternalPluginHost());

            expect(root.classList.contains("studio-external-plugin-host")).toBe(true);
            expect(root.classList.contains("ym-external-plugin-host")).toBe(false);
            expect(getRoleElement(root, "external-plugin-content")
                .classList.contains("studio-external-plugin-content")).toBe(true);
            expect(getRoleElement(root, "external-plugin-content")
                .hasAttribute("data-dnd-no-drag")).toBe(true);
        });
    });

    it("uses a studio template for modal dialogs", () => {
        withStudioTheme(() => {
            let root = getRoot(new ModalDialog());

            expect(root.classList.contains("studio-modal-dialog")).toBe(true);
            expect(getRoleElement(root, "modal-surface")
                .classList.contains("studio-modal-dialog__surface")).toBe(true);
            expect(getRoleElement(root, "modal-content")
                .classList.contains("studio-modal-dialog__content")).toBe(true);
        });
    });

    it("keeps DnD markers on studio templates", () => {
        withStudioTheme(() => {
            let frameRoot = getRoot(new Frame());
            let frameLeft = getRoleElement(frameRoot, "frame-left");
            let frameRight = getRoleElement(frameRoot, "frame-right");
            expect(frameLeft.hasAttribute("data-dnd-dropzone")).toBe(false);
            expect(frameRight.hasAttribute("data-dnd-dropzone")).toBe(false);

            let dockItems = getRoleElement(getRoot(new DockArea()), "dock-area-items");
            expect(dockItems.getAttribute("data-dnd-dropzone")).toBe("items");
            expect(dockItems.getAttribute("data-dnd-role")).toBe("items");

            let palettesRoot = getRoot(new Palettes());
            expect(palettesRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoleElement(palettesRoot, "panel-drag-handle")
                .getAttribute("data-dnd-draghandle")).toBe("dock-item");
            let palettesSlots = getRoleElement(palettesRoot, "panel-slots");
            expect(palettesSlots.getAttribute("data-dnd-dropzone")).toBe("slots");
            expect(palettesSlots.getAttribute("data-dnd-role")).toBe("default");

            let instrumentsRoot = getRoot(new Instruments());
            expect(instrumentsRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoleElement(instrumentsRoot, "panel-drag-handle")
                .getAttribute("data-dnd-draghandle")).toBe("dock-item");

            let tabContainerList = getRoleElement(getRoot(new TabContainer()), "tabs-list");
            expect(tabContainerList.getAttribute("data-dnd-dropzone")).toBe("tabs");
            expect(tabContainerList.getAttribute("data-dnd-role")).toBe("tabs");

            let stripItems = getRoleElement(getRoot(new HorizontalDndStrip()), "horizontal-dnd-strip-items");
            expect(stripItems.getAttribute("data-dnd-dropzone")).toBe("items");
            expect(stripItems.getAttribute("data-dnd-role")).toBe("items");

            let fileSurface = getRoleElement(getRoot(new FileDropZone()), "file-drop-zone-surface");
            expect(fileSurface.getAttribute("data-dnd-dropzone")).toBe("files");
            expect(fileSurface.getAttribute("data-dnd-role")).toBe("files");

            let slotRoot = getRoot(new Slot());
            expect(slotRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(slotRoot.querySelector("[data-dnd-draghandle]")).toBeInstanceOf(Element);
            expect(getRoot(new Tab()).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoot(new HorizontalDndItem()).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoot(new HtmlSnippet()).hasAttribute("data-dnd-draggable")).toBe(true);
        });
    });

    it("clips slot and external plugin shells while nested plugin UI owns scrolling", () => {
        let style = getStudioThemeStyle();
        let floatingContentRule = style.match(/\.studio-page__right-space:not\(\[data-ym-size-mode="max"\]\) \.studio-slot__content\s*\{[^}]*\}/);
        let maxContentRule = style.match(/\.studio-page__right-space\[data-ym-size-mode="max"\] \.studio-slot__content\s*\{[^}]*\}/);
        let baseBodyRule = style.match(/\.studio-slot__body\s*\{[^}]*\}/);
        let bodyRule = style.match(/\.studio-page__right-space:not\(\[data-ym-size-mode="max"\]\) \.studio-slot__body\s*\{[^}]*\}/);
        let externalHostRule = style.match(/\.studio-external-plugin-host,\s*\.studio-external-plugin-content\s*\{[^}]*\}/);

        expect(floatingContentRule).not.toBeNull();
        expect(floatingContentRule[0]).toContain("width: 240px;");
        expect(floatingContentRule[0]).not.toContain("max-width: 100%;");
        expect(maxContentRule).not.toBeNull();
        expect(maxContentRule[0]).toContain("max-width: 100%;");
        expect(baseBodyRule).not.toBeNull();
        expect(baseBodyRule[0]).toContain("min-width: 0;");
        expect(baseBodyRule[0]).toContain("max-width: 100%;");
        expect(baseBodyRule[0]).toContain("overflow: hidden;");
        expect(bodyRule).not.toBeNull();
        expect(bodyRule[0]).toContain("overflow: hidden;");
        expect(externalHostRule).not.toBeNull();
        expect(externalHostRule[0]).toContain("max-width: 100%;");
        expect(externalHostRule[0]).toContain("overflow: hidden;");
        expect(style).not.toContain("data-ym-size-height");
        expect(style).not.toContain(".studio-slot__body .ym-cont");
    });

    it("lets trailing sized split panes fill parent layout growth", () => {
        let style = getStudioThemeStyle();
        let trailingPaneRule = style.match(/\.studio-split-pane > \.studio-split-pane__pane\[data-ym-state-sized="true"\]:last-child:not\(\[data-ym-state-collapsed\]\):not\(\[data-ym-pane-id\$="-reveal"\]\)\s*\{[^}]*\}/);
        let hiddenEdgeDividerRule = style.match(/\.studio-split-pane__divider\[data-ym-state-collapsed-edge="true"\]\s*\{[^}]*\}/);

        expect(trailingPaneRule).not.toBeNull();
        expect(trailingPaneRule[0]).toContain("flex-grow: 1;");
        expect(hiddenEdgeDividerRule).not.toBeNull();
        expect(hiddenEdgeDividerRule[0]).toContain("display: none;");
        expect(hiddenEdgeDividerRule[0]).toContain("pointer-events: none;");
    });

    it("lets dock side spaces grow to multiple dock items", () => {
        let style = getStudioThemeStyle();
        let rootRule = style.match(/:root:where\(\[data-ym-page\]\),\s*:where\(\[data-ym-editor\]\)\s*\{[^}]*\}/);
        let documentRule = style.match(/html:where\(\[data-ym-page\]\),\s*:where\(\[data-ym-page\]\) body,\s*:where\(\[data-ym-editor\]\)\s*\{[^}]*\}/);
        let pageRule = style.match(/\.studio-page\s*\{[^}]*\}/);
        let middleRowRule = style.match(/\.studio-page__middle-row\s*\{[^}]*\}/);
        let leftSideRule = style.match(/\.studio-page__side-space--left\s*\{[^}]*\}/);
        let leftExpandedPanelRule = style.match(/\.studio-page__side-space--left \.studio-page__right-space\[data-ym-size-mode="max"\]\s*\{[^}]*\}/);
        let leftPanelActionsRule = style.match(/\.studio-page__side-space--left \.studio-page__right-space \.studio-panel__top-actions,[\s\S]*?\.studio-page__right-space\[data-ym-position="left"\] \.studio-panel__top-actions\s*\{[^}]*\}/);
        let leftPanelToggleRule = style.match(/\.studio-page__side-space--left \.studio-page__right-space \.studio-panel__top-action--toggle,[\s\S]*?\.studio-page__right-space\[data-ym-position="left"\] \.studio-panel__top-action--toggle\s*\{[^}]*\}/);
        let leftPanelRule = style.match(/\.studio-panel--left\s*\{[^}]*\}/);
        let dockItemsRule = style.match(/\.studio-dock-area__items\s*\{[^}]*\}/);
        let emptyDockItemsRule = style.match(/\.studio-dock-area__items:empty\s*\{[^}]*\}/);

        expect(rootRule).not.toBeNull();
        expect(rootRule[0]).toContain("--frame-side-gap: 6px;");
        expect(documentRule).not.toBeNull();
        expect(documentRule[0]).toContain("overflow: hidden;");
        expect(pageRule).not.toBeNull();
        expect(pageRule[0]).toContain("min-width: 0;");
        expect(pageRule[0]).toContain("min-height: 0;");
        expect(middleRowRule).not.toBeNull();
        expect(middleRowRule[0]).not.toContain("padding-inline:");
        expect(leftExpandedPanelRule).not.toBeNull();
        expect(leftExpandedPanelRule[0]).toContain("margin-left: var(--frame-side-gap);");
        expect(leftExpandedPanelRule[0]).not.toContain("margin-right:");
        expect(style).not.toContain(".studio-page__side-space--right .studio-page__right-space[data-ym-size-mode=\"max\"]");
        expect(leftPanelActionsRule).not.toBeNull();
        expect(leftPanelActionsRule[0]).toContain("flex-direction: row-reverse;");
        expect(leftPanelToggleRule).not.toBeNull();
        expect(leftPanelToggleRule[0]).toContain("margin-left: 0;");
        expect(leftPanelToggleRule[0]).toContain("margin-right: 0;");
        expect(leftPanelToggleRule[0]).not.toContain("margin-right: auto;");
        expect(leftSideRule).not.toBeNull();
        expect(leftSideRule[0]).toContain("flex: 0 0 auto;");
        expect(leftSideRule[0]).toContain("width: auto;");
        expect(leftSideRule[0]).toContain("min-width: 0;");
        expect(leftSideRule[0]).not.toContain("flex: 0 0 var(--left-panel-width);");
        expect(leftPanelRule).not.toBeNull();
        expect(leftPanelRule[0]).toContain("flex: 0 0 var(--left-panel-width);");
        expect(leftPanelRule[0]).toContain("width: var(--left-panel-width);");
        expect(leftPanelRule[0]).toContain("min-width: var(--left-panel-width);");
        expect(dockItemsRule).not.toBeNull();
        expect(dockItemsRule[0]).toContain("flex-direction: row;");
        expect(emptyDockItemsRule).not.toBeNull();
        expect(emptyDockItemsRule[0]).toContain("flex-basis: var(--frame-side-gap);");
        expect(emptyDockItemsRule[0]).toContain("width: var(--frame-side-gap);");
        expect(style).toContain(".studio-page__side-space--left .studio-page__right-space .studio-panel__top-action--toggle svg");
        expect(style).toContain(".studio-page__side-space--left .studio-page__right-space[data-ym-size-mode=\"max\"] .studio-panel__top-action--toggle svg");
    });

});
