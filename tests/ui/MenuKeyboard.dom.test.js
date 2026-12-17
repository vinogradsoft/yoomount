// @vitest-environment jsdom

import {afterEach, describe, expect, it, vi} from "vitest";
import MenuBar from "../../src/components/MenuBar.js";
import TopBar from "../../src/components/TopBar.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import {createRoleTemplate} from "../../src/components/ui/RoleTemplate.js";

let bars = [];
afterEach(() => {
    for (let bar of bars) {
        bar.clearSelection();
        bar.removeFromDocument();
    }
    bars = [];
    document.body.innerHTML = "";
});

function setup() {
    let bar = new MenuBar();
    bar.createMenuItems({menus: [
        {path: "File/Open", command: "open"},
        {path: "File/Disabled", command: "disabled"},
        {path: "File/More/Recent", command: "recent"},
        {path: "Edit/Undo", command: "undo"}
    ]});
    bar.getMenuEntryByPath("File/Disabled").setEnable(false);
    let execute = vi.fn();
    bar.setCommandExecutor({executeMenuCommand: execute});
    document.body.append(bar.getHtml().get());
    bar.insertToDocument();
    bars.push(bar);
    let root = (path) => document.getElementById(bar.getMenuEntryByPath(path).getId());
    root("File").focus();
    return {bar, root, execute};
}

function key(key, shiftKey = false) {
    let event = new KeyboardEvent("keydown", {key, shiftKey, bubbles: true, cancelable: true});
    document.activeElement.dispatchEvent(event);
    return event;
}

describe("menu keyboard navigation", () => {
    it.each(["hidden", "disabled"])("closes the popup chain when its owner becomes %s", (mode) => {
        let {bar, root, execute} = setup();
        let owner = bar.getMenuEntryByPath("File");
        key("ArrowDown"); key("End"); key("ArrowRight");
        expect(document.querySelectorAll('[data-ym-role="popup-menu-root"]')).toHaveLength(2);

        if (mode === "hidden") owner.setVisible(false);
        else owner.getModel().setEnabled(false);

        expect(bar.hasSelection()).toBe(false);
        expect(document.querySelectorAll('[data-ym-role="popup-menu-root"]')).toHaveLength(0);
        owner.getMenuManager().openMenu();
        expect(owner.getMenu().isVisible()).toBe(false);
        expect(execute).not.toHaveBeenCalled();
        owner.setVisible(true); owner.setEnable(true);
        expect(bar.hasSelection()).toBe(false);
        root("File").focus(); key("ArrowDown"); key("Enter");
        expect(execute).toHaveBeenCalledTimes(1);
    });

    it("propagates ancestor hiding through direct children without changing their own visibility", () => {
        let {bar, root, execute} = setup();
        let outer = new TopBar(), inner = new TopBar();
        outer.add(inner); inner.add(bar);
        document.body.append(outer.getHtml().get()); outer.insertToDocument();
        let owner = bar.getMenuEntryByPath("File");
        root("File").focus(); key("ArrowDown");

        outer.setVisible(false);

        expect(bar.hasSelection()).toBe(false);
        expect(owner.getMenu().isVisible()).toBe(false);
        expect(bar.isVisible()).toBe(true);
        expect(owner.isVisible()).toBe(true);
        owner.getMenuManager().openMenu();
        expect(owner.getMenu().isVisible()).toBe(false);
        outer.setVisible(true);
        expect(bar.hasSelection()).toBe(false);
        root("File").focus(); key("ArrowDown"); key("Enter");
        expect(execute).toHaveBeenCalledTimes(1);
        outer.removeFromDocument();
    });

    it("closes popup focus on tab deactivation while retaining the menu bar DOM", () => {
        let {bar, root} = setup();
        let tabs = new TabbedPane();
        tabs.openContext({contextId: "a", title: "A", content: bar});
        tabs.openContext({contextId: "b", title: "B", content: new TopBar(), select: false});
        document.body.append(tabs.getHtml().get()); tabs.insertToDocument();
        let oldRoot = bar.getHtml().get();
        root("File").focus(); key("ArrowDown");
        tabs.selectContext("b");

        expect(bar.hasSelection()).toBe(false);
        expect(bar.getMenuEntryByPath("File").getMenu().isVisible()).toBe(false);
        expect(bar.isDocumentInserted()).toBe(true);
        expect(bar.getHtml().get()).toBe(oldRoot);
        tabs.selectContext("a");
        expect(bar.hasSelection()).toBe(false);
        root("File").focus(); key("ArrowDown");
        expect(document.activeElement).toBe(root("File/Open"));
        tabs.removeFromDocument();
    });

    it("keeps an unrelated open menu when an unselected sibling is hidden", () => {
        let {bar} = setup();
        key("ArrowDown");
        bar.getMenuEntryByPath("Edit").setVisible(false);
        expect(bar.getMenuEntryByPath("File").getMenu().isVisible()).toBe(true);
    });

    it("closes owned popup chains when removing the bar and supports mounting it again", () => {
        let parent = new TopBar();
        let bar = new MenuBar();
        bars.push(bar);
        bar.createMenuItems({menus: [{path: "File/More/Open", command: "open"}]});
        parent.add(bar);
        document.body.append(parent.getHtml().get());
        parent.insertToDocument();
        let owner = bar.getMenuEntryByPath("File");
        document.getElementById(owner.getId()).focus();
        key("ArrowDown"); key("ArrowRight");
        expect(document.querySelectorAll('[data-ym-role="popup-menu-root"]')).toHaveLength(2);

        parent.removeComponent(bar);

        expect(bar.hasSelection()).toBe(false);
        expect(document.querySelectorAll('[data-ym-role="popup-menu-root"]')).toHaveLength(0);
        expect(owner.getMenu().isDocumentInserted()).toBe(false);
        expect(bar.getMenuEntryByPath("File/More").getMenu().isVisible()).toBe(false);
        parent.add(bar);
        document.getElementById(owner.getId()).focus();
        key("ArrowDown"); key("ArrowRight");
        expect(document.activeElement.id).toBe(bar.getMenuEntryByPath("File/More/Open").getId());
    });

    it("removes the open popup when deleting its last menu entry", () => {
        let bar = new MenuBar();
        bars.push(bar);
        bar.createMenuItems({menus: [{path: "File/More/Open", command: "open"}]});
        document.body.append(bar.getHtml().get()); bar.insertToDocument();
        let owner = bar.getMenuEntryByPath("File");
        let manager = owner.getMenuManager();
        document.getElementById(owner.getId()).focus();
        key("ArrowDown"); key("ArrowRight");

        bar.removeMenuItems({menus: [{path: "File/More/Open"}]});

        expect(bar.getMenuBarItems()).toHaveLength(0);
        expect(document.querySelectorAll('[data-ym-role="popup-menu-root"]')).toHaveLength(0);
        expect(manager.getComponent()).toBe(null);
        expect(manager.popupMenus).toHaveLength(0);
        expect(manager.menuItems).toHaveLength(0);
    });

    it("restores root and popup keyboard listeners after repeated template rebuilds", () => {
        let {bar, root, execute} = setup();
        let owner = bar.getMenuEntryByPath("File");
        for (let i = 0; i < 2; i++) {
            owner.setRoleTemplate(createRoleTemplate({...owner.getUI().getBuiltinRoleTemplate()}));
            expect(root("File").querySelector('[data-ym-role="menu-bar-item-title"]').textContent).toBe("File");
            root("File").focus();
            key("ArrowDown");
            expect(document.activeElement).toBe(root("File/Open"));
            let popup = owner.getMenu();
            popup.setLocation(12, 34);
            let openElement = root("File/Open");
            popup.setRoleTemplate(createRoleTemplate({...popup.getUI().getBuiltinRoleTemplate()}));
            expect(popup.getHtml().get().getAttribute("data-ym-state-open")).toBe("true");
            expect(popup.getHtml().get().style.left).toBe("12px");
            expect(popup.getHtml().get().style.top).toBe("34px");
            expect(root("File/Open")).toBe(openElement);
            root("File/Open").focus();
            key("ArrowDown");
            expect(document.activeElement).toBe(root("File/More"));
            key("Home"); key("Enter");
            expect(bar.hasSelection()).toBe(false);
            expect(execute).toHaveBeenCalledTimes(i + 1);
        }
    });

    it("makes the menu bar reachable, opens it and navigates enabled items", () => {
        let {bar, root} = setup();
        expect(root("File").tabIndex).toBe(0);
        key("ArrowDown");
        expect(bar.getMenuEntryByPath("File").getMenu().isVisible()).toBe(true);
        expect(document.activeElement).toBe(root("File/Open"));
        key("ArrowDown");
        expect(document.activeElement).toBe(root("File/More"));
        key("ArrowDown");
        expect(document.activeElement).toBe(root("File/Open"));
        key("End");
        expect(document.activeElement).toBe(root("File/More"));
        key("Home");
        expect(document.activeElement).toBe(root("File/Open"));
        key("Escape");
        expect(bar.hasSelection()).toBe(false);
        expect(document.activeElement).toBe(root("File"));
    });

    it("opens nested menus, returns on Escape and invokes a leaf exactly once", () => {
        let {bar, root, execute} = setup();
        key(" ");
        key("End");
        key("ArrowRight");
        expect(document.activeElement).toBe(root("File/More/Recent"));
        key("Escape");
        expect(document.activeElement).toBe(root("File/More"));
        expect(bar.getMenuEntryByPath("File/More").getMenu().isVisible()).toBe(false);
        expect(bar.hasSelection()).toBe(true);
        key("ArrowRight");
        key("Enter");
        expect(execute).toHaveBeenCalledTimes(1);
        expect(execute).toHaveBeenCalledWith(expect.objectContaining({command: "recent"}));
        expect(bar.hasSelection()).toBe(false);
        expect(document.activeElement).toBe(root("File"));
    });

    it("switches root menus with arrows and closes on Tab without trapping focus", () => {
        let {bar, root} = setup();
        key("ArrowRight");
        expect(document.activeElement).toBe(root("Edit"));
        expect(bar.hasSelection()).toBe(false);
        key("ArrowUp");
        expect(document.activeElement).toBe(root("Edit/Undo"));
        key("ArrowLeft");
        expect(document.activeElement).toBe(root("File/Open"));
        expect(key("Tab").defaultPrevented).toBe(false);
        expect(bar.hasSelection()).toBe(false);
        expect(document.activeElement).toBe(root("File"));
        key("Enter");
        let outside = document.createElement("button");
        document.body.append(outside);
        outside.focus();
        expect(bar.hasSelection()).toBe(false);
        expect(document.activeElement).toBe(outside);
    });

    it("closes a mouse-opened menu on Escape and supports reopening after DOM removal", () => {
        let {bar, root, execute} = setup();
        root("File").click();
        expect(bar.hasSelection()).toBe(true);
        key("Escape");
        expect(bar.hasSelection()).toBe(false);
        for (let i = 0; i < 2; i++) {
            key("Enter");
            key("Enter");
        }
        expect(execute).toHaveBeenCalledTimes(2);
    });
});
