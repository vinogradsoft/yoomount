// @vitest-environment jsdom

import {beforeAll, describe, expect, it, vi} from "vitest";

let ExternalPluginHost;
let Frame;
let HorizontalDndItem;
let HorizontalDndStrip;
let IconButton;
let Instruments;
let MenuBar;
let MenuBarItem;
let MenuItem;
let Palettes;
let PopUpMenu;
let Slot;
let Tab;
let TabbedPane;
let TabContainer;
let Tool;
let TopBar;
let ThemeManager;

beforeAll(async () => {
    vi.resetModules();
    vi.unmock("../../src/components/ui/TabUI.js");
    vi.unmock("../../src/components/ui/TabContainerUI.js");

    ({default: ExternalPluginHost} = await import("../../src/components/ExternalPluginHost.js"));
    ({default: Frame} = await import("../../src/components/Frame.js"));
    ({default: HorizontalDndItem} = await import("../../src/components/HorizontalDndItem.js"));
    ({default: HorizontalDndStrip} = await import("../../src/components/HorizontalDndStrip.js"));
    ({default: IconButton} = await import("../../src/components/IconButton.js"));
    ({default: Instruments} = await import("../../src/components/Instruments.js"));
    ({default: MenuBar} = await import("../../src/components/MenuBar.js"));
    ({default: MenuBarItem} = await import("../../src/components/MenuBarItem.js"));
    ({default: MenuItem} = await import("../../src/components/MenuItem.js"));
    ({default: Palettes} = await import("../../src/components/Palettes.js"));
    ({default: PopUpMenu} = await import("../../src/components/PopUpMenu.js"));
    ({default: Slot} = await import("../../src/components/Slot.js"));
    ({default: Tab} = await import("../../src/components/Tab.js"));
    ({default: TabbedPane} = await import("../../src/components/TabbedPane.js"));
    ({default: TabContainer} = await import("../../src/components/TabContainer.js"));
    ({default: Tool} = await import("../../src/components/Tool.js"));
    ({default: TopBar} = await import("../../src/components/TopBar.js"));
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

describe("Template contract", () => {

    it("keeps required role markers on default component templates", () => {
        let themeManager = ThemeManager.getInstance();
        let previousTheme = themeManager.getTheme();

        try {
            themeManager.setTheme(null);

            let cases = [
                {
                    create: () => new Frame(),
                    roles: ["frame-root", "frame-top", "frame-left", "frame-center", "frame-right", "frame-bottom"]
                },
                {
                    create: () => new MenuBar(),
                    roles: ["menu-bar-root"]
                },
                {
                    create: () => new MenuBarItem(),
                    roles: ["menu-bar-item-root", "menu-bar-item-title"]
                },
                {
                    create: () => new PopUpMenu(),
                    roles: ["popup-menu-root"]
                },
                {
                    create: () => new MenuItem(),
                    roles: ["menu-item-root", "menu-item-icon", "menu-item-title", "menu-item-info"]
                },
                {
                    create: () => new Palettes(),
                    roles: ["panel-root", "panel-slots", "panel-expand-trigger", "panel-collapse-trigger", "panel-minimize-trigger"]
                },
                {
                    create: () => new Instruments(),
                    roles: ["panel-root", "panel-slots"]
                },
                {
                    create: () => new Slot(),
                    roles: ["slot-root", "slot-icon", "slot-head", "slot-title", "slot-content"]
                },
                {
                    create: () => new Tool(),
                    roles: ["tool-root", "tool-icon"]
                },
                {
                    create: () => new TopBar(),
                    roles: ["top-bar-root"]
                },
                {
                    create: () => new IconButton(),
                    roles: ["icon-button-root"]
                },
                {
                    create: () => new TabbedPane(),
                    roles: ["tabs-container", "workspace-container"]
                },
                {
                    create: () => new TabContainer(),
                    roles: ["tabs-list", "tabs-overflow-space", "tabs-header-controls"]
                },
                {
                    create: () => new Tab(),
                    roles: ["tab-root", "tab-icon", "tab-title", "tab-close-trigger"]
                },
                {
                    create: () => new HorizontalDndStrip(),
                    roles: ["horizontal-dnd-strip-root", "horizontal-dnd-strip-items"]
                },
                {
                    create: () => new HorizontalDndItem(),
                    roles: ["horizontal-dnd-item-root", "horizontal-dnd-item-label"]
                },
                {
                    create: () => new ExternalPluginHost(),
                    roles: ["external-plugin-host", "external-plugin-content"]
                }
            ];

            for (let i = 0; i < cases.length; i++) {
                expectRoles(getRoot(cases[i].create()), cases[i].roles);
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

            let slot = new Slot();
            expectRoleTarget(slot, "head", "slot-head");
            expectRoleTarget(slot, "control", "slot-content");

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
            expect(getRoot(slot).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(slot.getDraggableProgram()).toBeTruthy();

            let tab = new Tab();
            let tabRoot = getRoot(tab);
            expect(tabRoot.hasAttribute("data-dnd-draggable")).toBe(true);
            expect(tabRoot.querySelector("[data-dnd-draghandle]")).toBeInstanceOf(Element);
            expect(tab.getDraggableProgram()).toBeTruthy();

            let palettes = new Palettes();
            let panelSlots = getRoleElement(getRoot(palettes), "panel-slots");
            expect(panelSlots.getAttribute("data-dnd-dropzone")).toBe("slots");
            expect(panelSlots.getAttribute("data-dnd-role")).toBe("default");
            expect(palettes.getDropZoneProgram("slots")).toBeTruthy();

            let tabContainer = new TabContainer();
            let tabsList = getRoleElement(getRoot(tabContainer), "tabs-list");
            expect(tabsList.getAttribute("data-dnd-dropzone")).toBe("tabs");
            expect(tabsList.getAttribute("data-dnd-role")).toBe("tabs");
            expect(tabContainer.getDropZoneProgram("tabs")).toBeTruthy();

            let strip = new HorizontalDndStrip();
            let stripItems = getRoleElement(getRoot(strip), "horizontal-dnd-strip-items");
            expect(stripItems.getAttribute("data-dnd-dropzone")).toBe("items");
            expect(stripItems.getAttribute("data-dnd-role")).toBe("items");
            expect(strip.getDropZoneProgram("items")).toBeTruthy();

            let item = new HorizontalDndItem();
            expect(getRoot(item).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(item.getDraggableProgram()).toBeTruthy();
        } finally {
            themeManager.setTheme(previousTheme);
        }
    });

});
