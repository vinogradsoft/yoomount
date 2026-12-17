// @vitest-environment jsdom

import {beforeAll, describe, expect, it, vi} from "vitest";
import {createComponentTemplateCases} from "../support/componentTemplateContract.js";

let ExternalPluginHost;
let FileDropZone;
let Frame;
let ColorPicker;
let DockArea;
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
let ProgressBar;
let PopUpMenu;
let Slider;
let Slot;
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
    ({default: FileDropZone} = await import("../../src/components/FileDropZone.js"));
    ({default: ColorPicker} = await import("../../src/components/ColorPicker.js"));
    ({default: DockArea} = await import("../../src/components/DockArea.js"));
    ({default: Frame} = await import("../../src/components/Frame.js"));
    ({default: HtmlSnippet} = await import("../../src/components/HtmlSnippet.js"));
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
    ({default: ProgressBar} = await import("../../src/components/ProgressBar.js"));
    ({default: PopUpMenu} = await import("../../src/components/PopUpMenu.js"));
    ({default: Slider} = await import("../../src/components/Slider.js"));
    ({default: Slot} = await import("../../src/components/Slot.js"));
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
    let name = component != null && typeof component.getName === "function"
        ? component.getName()
        : component != null && component.constructor != null
            ? component.constructor.name
            : "unknown";
    let parent = component != null && typeof component.getParent === "function"
        ? component.getParent()
        : null;
    let parentName = parent != null && typeof parent.getName === "function"
        ? parent.getName()
        : "none";
    expect(element, name + " parent=" + parentName).toBeInstanceOf(Element);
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

function expectRoleTarget(component, role, expectedMarker) {
    let target = component.getUI().resolveRoleTarget(component, role);
    expect(target).toBe(getRoleElement(getRoot(component), expectedMarker));
}

function expectNoLegacyClassNamespace(component) {
    let root = getRoot(component);
    let elements = [root].concat(Array.from(root.querySelectorAll("*")));
    let legacyClassNames = elements
        .flatMap((element) => Array.from(element.classList))
        .filter((className) => className.startsWith("ym-"));

    expect(legacyClassNames).toEqual([]);
}

function createTemplateCases() {
    return createComponentTemplateCases({
        ExternalPluginHost,
        FileDropZone,
        ColorPicker,
        Frame,
        DockArea,
        HtmlSnippet,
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
        ProgressBar,
        PopUpMenu,
        Slider,
        Slot,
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

describe("Template contract", () => {

    it("keeps required role markers on default component templates", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            themeManager.setTheme(null);

            let cases = createTemplateCases();

            for (let i = 0; i < cases.length; i++) {
                expectRoles(getRoot(cases[i].create()), cases[i].roles);
            }
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

    it("uses studio templates by default for platform component inventory", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            themeManager.setTheme(null);

            let cases = createTemplateCases();
            for (let i = 0; i < cases.length; i++) {
                expectNoLegacyClassNamespace(cases[i].create());
            }
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

    it("keeps child projection roles mapped to their template markers", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            themeManager.setTheme(null);

            let frame = new Frame();
            expectRoleTarget(frame, "top", "frame-top");
            expectRoleTarget(frame, "left", "frame-left");
            expectRoleTarget(frame, "center", "frame-center");
            expectRoleTarget(frame, "right", "frame-right");
            expectRoleTarget(frame, "bottom", "frame-bottom");

            let palettes = new Palettes();
            expectRoleTarget(palettes, "default", "panel-slots");

            let instruments = new Instruments();
            expectRoleTarget(instruments, "default", "panel-slots");

            let dockArea = new DockArea();
            expectRoleTarget(dockArea, "items", "dock-area-items");

            let list = new List();
            expectRoleTarget(list, "items", "list-items");

            let colorPicker = new ColorPicker();
            expectRoleTarget(colorPicker, "input", "color-picker-input");
            expectRoleTarget(colorPicker, "alphaInput", "color-picker-alpha-input");
            expectRoleTarget(colorPicker, "alphaValue", "color-picker-alpha-value");
            expectRoleTarget(colorPicker, "preview", "color-picker-preview");
            expectRoleTarget(colorPicker, "value", "color-picker-value");

            let progressBar = new ProgressBar();
            expectRoleTarget(progressBar, "track", "progress-bar-track");
            expectRoleTarget(progressBar, "value", "progress-bar-value");

            let slider = new Slider();
            expectRoleTarget(slider, "input", "slider-input");
            expectRoleTarget(slider, "value", "slider-value");

            let modal = new ModalDialog();
            expectRoleTarget(modal, "content", "modal-content");
            expectRoleTarget(modal, "actions", "modal-actions");

            let slot = new Slot();
            expectRoleTarget(slot, "head", "slot-head");
            expectRoleTarget(slot, "control", "slot-content");

            let splitPane = new SplitPane();
            expect(splitPane.getUI().resolveRoleTarget(splitPane, "start").getAttribute("data-ym-pane-id")).toBe("start");
            expect(splitPane.getUI().resolveRoleTarget(splitPane, "end").getAttribute("data-ym-pane-id")).toBe("end");
            expect(splitPane.getUI().resolveRoleTarget(splitPane, "pane:start").getAttribute("data-ym-pane-id")).toBe("start");

            let tabbedPane = new TabbedPane();
            expectRoleTarget(tabbedPane, "tabContainer", "tabs-container");
            expectRoleTarget(tabbedPane, "editor", "workspace-container");

            let tabContainer = new TabContainer();
            expectRoleTarget(tabContainer, "tabs", "tabs-list");
            expectRoleTarget(tabContainer, "tabHeaderControls", "tabs-header-controls");

            let menuItem = new MenuItem();
            expectRoleTarget(menuItem, "icon", "menu-item-icon");
            expectRoleTarget(menuItem, "label", "menu-item-title");
            expectRoleTarget(menuItem, "info", "menu-item-info");

            let strip = new HorizontalDndStrip();
            expectRoleTarget(strip, "items", "horizontal-dnd-strip-items");

            let item = new HorizontalDndItem();
            expectRoleTarget(item, "label", "horizontal-dnd-item-label");

            let host = new ExternalPluginHost();
            expectRoleTarget(host, "content", "external-plugin-content");

            let fileDropZone = new FileDropZone();
            expectRoleTarget(fileDropZone, "surface", "file-drop-zone-surface");
            expectRoleTarget(fileDropZone, "input", "file-drop-zone-input");
            expectRoleTarget(fileDropZone, "files", "file-drop-zone-files");

            let htmlSnippet = new HtmlSnippet();
            expectRoleTarget(htmlSnippet, "label", "html-snippet-label");
            expectRoleTarget(htmlSnippet, "description", "html-snippet-description");
            expectRoleTarget(htmlSnippet, "code", "html-snippet-code");
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

    it("keeps DnD wiring markers aligned with component programs", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            themeManager.setTheme(null);

            let slot = new Slot();
            let slotRoot = getRoot(slot);
            expect(slotRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(Array.from(slotRoot.querySelectorAll("[data-dnd-draghandle]"))
                .map((element) => element.getAttribute("data-ym-role"))).toEqual([
                "slot-icon",
                "slot-head"
            ]);
            expect(slot.getDraggableProgram()).toBeTruthy();

            let tab = new Tab();
            let tabRoot = getRoot(tab);
            expect(tabRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(tabRoot.querySelector("[data-dnd-draghandle]")).toBeInstanceOf(Element);
            expect(tab.getDraggableProgram()).toBeTruthy();

            let frame = new Frame();
            let frameLeft = getRoleElement(getRoot(frame), "frame-left");
            let frameRight = getRoleElement(getRoot(frame), "frame-right");
            expect(frameLeft.hasAttribute("data-dnd-dropzone")).toBe(false);
            expect(frameRight.hasAttribute("data-dnd-dropzone")).toBe(false);
            expect(frame.getDropZoneProgram("left")).toBeNull();
            expect(frame.getDropZoneProgram("right")).toBeNull();

            let dockArea = new DockArea();
            let dockItems = getRoleElement(getRoot(dockArea), "dock-area-items");
            expect(dockItems.getAttribute("data-dnd-dropzone")).toBe("items");
            expect(dockItems.getAttribute("data-dnd-role")).toBe("items");
            expect(dockArea.getDropZoneProgram("items")).toBeTruthy();

            let palettes = new Palettes();
            let palettesRoot = getRoot(palettes);
            expect(palettesRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoleElement(palettesRoot, "panel-drag-handle")
                .getAttribute("data-dnd-draghandle")).toBe("dock-item");
            expect(palettes.getDraggableProgram()).toBeTruthy();
            let panelSlots = getRoleElement(getRoot(palettes), "panel-slots");
            expect(panelSlots.getAttribute("data-dnd-dropzone")).toBe("slots");
            expect(panelSlots.getAttribute("data-dnd-role")).toBe("default");
            expect(palettes.getDropZoneProgram("slots")).toBeTruthy();

            let instruments = new Instruments();
            let instrumentsRoot = getRoot(instruments);
            expect(instrumentsRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoleElement(instrumentsRoot, "panel-drag-handle")
                .getAttribute("data-dnd-draghandle")).toBe("dock-item");
            expect(instruments.getDraggableProgram()).toBeTruthy();

            let tabContainer = new TabContainer();
            let tabsList = getRoleElement(getRoot(tabContainer), "tabs-list");
            expect(tabsList.getAttribute("data-dnd-dropzone")).toBe("tabs");
            expect(tabsList.getAttribute("data-dnd-role")).toBe("tabs");
            expect(tabContainer.getDropZoneProgram("tabs")).toBeTruthy();

            let tabbedPane = new TabbedPane();
            let workspace = getRoleElement(getRoot(tabbedPane), "workspace-container");
            expect(workspace.getAttribute("data-dnd-dropzone")).toBe("workspace-split");
            expect(workspace.getAttribute("data-dnd-role")).toBe("workspace");
            expect(tabbedPane.getDropZoneProgram("workspace-split")).toBeTruthy();

            let strip = new HorizontalDndStrip();
            let stripItems = getRoleElement(getRoot(strip), "horizontal-dnd-strip-items");
            expect(stripItems.getAttribute("data-dnd-dropzone")).toBe("items");
            expect(stripItems.getAttribute("data-dnd-role")).toBe("items");
            expect(strip.getDropZoneProgram("items")).toBeTruthy();

            let item = new HorizontalDndItem();
            expect(getRoot(item).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(item.getDraggableProgram()).toBeTruthy();

            let htmlSnippet = new HtmlSnippet();
            expect(getRoot(htmlSnippet).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(htmlSnippet.getDraggableProgram()).toBeTruthy();

            let externalHost = new ExternalPluginHost();
            let externalContent = getRoleElement(getRoot(externalHost), "external-plugin-content");
            expect(externalContent.hasAttribute("data-dnd-no-drag")).toBe(true);

            let fileDropZone = new FileDropZone();
            let fileSurface = getRoleElement(getRoot(fileDropZone), "file-drop-zone-surface");
            expect(fileSurface.getAttribute("data-dnd-dropzone")).toBe("files");
            expect(fileSurface.getAttribute("data-dnd-role")).toBe("files");
            expect(fileDropZone.getDropZoneProgram("files")).toBeTruthy();
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

});
