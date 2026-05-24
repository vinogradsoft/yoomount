// @vitest-environment jsdom

import {beforeAll, describe, expect, it, vi} from "vitest";
import {normalizeRuntimeThemeConfig} from "../../src/bootstrap/RuntimeThemeConfig.js";

let Frame;
let ExternalPluginHost;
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

describe("Studio theme contract", () => {

    it("keeps required runtime roles on studio templates", () => {
        withStudioTheme(() => {
            let cases = [
                {create: () => new Frame(), roles: ["frame-root", "frame-top", "frame-left", "frame-center", "frame-right", "frame-bottom"]},
                {create: () => new TopBar(), roles: ["top-bar-root"]},
                {create: () => new MenuBar(), roles: ["menu-bar-root"]},
                {create: () => new MenuBarItem(), roles: ["menu-bar-item-root", "menu-bar-item-title"]},
                {create: () => new PopUpMenu(), roles: ["popup-menu-root"]},
                {create: () => new MenuItem(), roles: ["menu-item-root", "menu-item-icon", "menu-item-title", "menu-item-info"]},
                {create: () => new Palettes(), roles: ["panel-root", "panel-slots", "panel-expand-trigger", "panel-collapse-trigger", "panel-minimize-trigger"]},
                {create: () => new Instruments(), roles: ["panel-root", "panel-slots"]},
                {create: () => new Slot(), roles: ["slot-root", "slot-icon", "slot-head", "slot-title", "slot-content"]},
                {create: () => new Tool(), roles: ["tool-root", "tool-icon"]},
                {create: () => new IconButton(), roles: ["icon-button-root"]},
                {create: () => new TabbedPane(), roles: ["tabs-container", "workspace-container"]},
                {create: () => new TabContainer(), roles: ["tabs-list", "tabs-overflow-space", "tabs-header-controls"]},
                {create: () => new Tab(), roles: ["tab-root", "tab-icon", "tab-title", "tab-close-trigger"]},
                {create: () => new HorizontalDndStrip(), roles: ["horizontal-dnd-strip-root", "horizontal-dnd-strip-items"]},
                {create: () => new HorizontalDndItem(), roles: ["horizontal-dnd-item-root", "horizontal-dnd-item-label"]},
                {create: () => new ExternalPluginHost(), roles: ["external-plugin-host", "external-plugin-content"]}
            ];

            for (let i = 0; i < cases.length; i++) {
                expectRoles(getRoot(cases[i].create()), cases[i].roles);
            }
        });
    });

    it("uses a studio template for external plugin hosts", () => {
        withStudioTheme(() => {
            let root = getRoot(new ExternalPluginHost());

            expect(root.classList.contains("studio-external-plugin-host")).toBe(true);
            expect(root.classList.contains("cmln-external-plugin-host")).toBe(false);
            expect(getRoleElement(root, "external-plugin-content")
                .classList.contains("studio-external-plugin-content")).toBe(true);
        });
    });

    it("keeps DnD markers on studio templates", () => {
        withStudioTheme(() => {
            let palettesSlots = getRoleElement(getRoot(new Palettes()), "panel-slots");
            expect(palettesSlots.getAttribute("data-dnd-dropzone")).toBe("slots");
            expect(palettesSlots.getAttribute("data-dnd-role")).toBe("default");

            let tabContainerList = getRoleElement(getRoot(new TabContainer()), "tabs-list");
            expect(tabContainerList.getAttribute("data-dnd-dropzone")).toBe("tabs");
            expect(tabContainerList.getAttribute("data-dnd-role")).toBe("tabs");

            let stripItems = getRoleElement(getRoot(new HorizontalDndStrip()), "horizontal-dnd-strip-items");
            expect(stripItems.getAttribute("data-dnd-dropzone")).toBe("items");
            expect(stripItems.getAttribute("data-dnd-role")).toBe("items");

            expect(getRoot(new Slot()).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoot(new Tab()).hasAttribute("data-dnd-draggable")).toBe(true);
            expect(getRoot(new HorizontalDndItem()).hasAttribute("data-dnd-draggable")).toBe(true);
        });
    });

});
