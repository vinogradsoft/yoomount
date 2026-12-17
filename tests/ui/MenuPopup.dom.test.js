// @vitest-environment jsdom

import {afterEach, beforeAll, describe, expect, it, vi} from "vitest";

let MenuItem;
let PopUpMenu;
let IconButton;
let MenuManager;

beforeAll(async () => {
    vi.resetModules();
    ({default: MenuItem} = await import("../../src/components/MenuItem.js"));
    ({default: PopUpMenu} = await import("../../src/components/PopUpMenu.js"));
    ({default: IconButton} = await import("../../src/components/IconButton.js"));
    ({default: MenuManager} = await import("../../src/components/MenuManager.js"));
});

afterEach(() => {
    document.body.innerHTML = "";
});

function appendRoot(component) {
    let html = component.getHtml();
    let element = html != null && typeof html.get === "function" ? html.get() : null;
    if (element != null && !document.body.contains(element)) {
        document.body.appendChild(element);
    }
}

describe("Menu and popup UI", () => {
    it("closes a button popup when its shared model is disabled through another controller", () => {
        let button = new IconButton(), peer = new IconButton();
        peer.setModel(button.getModel());
        let popup = new PopUpMenu(), leaf = new MenuItem();
        popup.add(leaf); button.setMenu(popup);
        appendRoot(button); button.insertToDocument();
        let manager = new MenuManager(); manager.setComponent(button);
        button.setSelected(true);
        expect(popup.isVisible()).toBe(true);

        peer.setEnable(false);

        expect(popup.isVisible()).toBe(false);
        expect(button.isUiAvailable()).toBe(false);
        manager.openMenu();
        expect(popup.isVisible()).toBe(false);
        peer.setEnable(true);
        expect(button.isUiAvailable()).toBe(true);
        expect(popup.isVisible()).toBe(false);
        button.setSelected(true);
        expect(popup.isVisible()).toBe(true);
        manager.setComponent(null); button.removeFromDocument();
    });


    it("renders menu item content and switches info area to submenu arrow when popup is attached", () => {
        let item = new MenuItem();
        item.setLabel("Open");
        item.setIcon("<svg data-icon=\"open\"></svg>");
        item.setLabelInfo("Ctrl+O");

        appendRoot(item);
        item.transform(item);

        let root = item.getHtml().get();
        expect(root.querySelector("[data-ym-role=\"menu-item-title\"]").innerHTML).toBe("Open");
        expect(root.querySelector("[data-ym-role=\"menu-item-icon\"]").innerHTML).toContain("data-icon=\"open\"");
        expect(root.querySelector("[data-ym-role=\"menu-item-info\"]").innerHTML).toBe("Ctrl+O");

        let submenu = new PopUpMenu();
        item.setMenu(submenu);

        expect(root.querySelector("[data-ym-role=\"menu-item-info\"]").textContent).toBe("›");
    });

    it("opens popup menus from selected owner state and closes owner on leaf item click", () => {
        let button = new IconButton();
        let popup = new PopUpMenu();
        let leaf = new MenuItem();
        leaf.setLabel("Leaf");
        popup.add(leaf);
        button.setMenu(popup);

        appendRoot(button);
        appendRoot(popup);
        button.insertToDocument();

        let buttonRoot = document.getElementById(button.getId());
        buttonRoot.getBoundingClientRect = () => ({
            left: 11,
            right: 31,
            top: 7,
            bottom: 17,
            width: 20,
            height: 10
        });

        let menuManager = new MenuManager();
        menuManager.setComponent(button);

        button.setSelected(true);

        let popupRoot = document.getElementById(popup.getId());
        expect(popup.isVisible()).toBe(true);
        expect(popupRoot).not.toBe(null);
        expect(popupRoot.getAttribute("data-ym-state-open")).toBe("true");

        popupRoot
            .querySelector("[data-ym-role=\"menu-item-root\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(button.isSelected()).toBe(false);
        expect(popup.isVisible()).toBe(false);
    });

    it("closes owner selection on blur outside popup but keeps focus when blur stays inside popup tree", async () => {
        let button = new IconButton();
        let popup = new PopUpMenu();
        let leaf = new MenuItem();
        leaf.setLabel("Leaf");
        popup.add(leaf);
        button.setMenu(popup);

        appendRoot(button);
        button.insertToDocument();

        let buttonRoot = document.getElementById(button.getId());
        buttonRoot.getBoundingClientRect = () => ({
            left: 0,
            right: 10,
            top: 0,
            bottom: 10,
            width: 10,
            height: 10
        });

        let menuManager = new MenuManager();
        menuManager.setComponent(button);
        button.setSelected(true);

        let popupRoot = document.getElementById(popup.getId());
        let popupItem = popupRoot.querySelector("[data-ym-role=\"menu-item-root\"]");
        let outside = document.createElement("button");
        document.body.appendChild(outside);

        buttonRoot.dispatchEvent(new FocusEvent("blur", {
            bubbles: true,
            relatedTarget: popupItem
        }));
        expect(button.isSelected()).toBe(true);

        buttonRoot.dispatchEvent(new FocusEvent("blur", {
            bubbles: true,
            relatedTarget: outside
        }));
        expect(button.isSelected()).toBe(false);
    });

    it("dispatches menu item actions only when the item is enabled and has a command", () => {
        let item = new MenuItem();
        let listener = {
            actionPerformed: vi.fn()
        };
        item.setLabel("Run");
        item.setActionCommand("run-command");
        item.addActionListener(listener);

        appendRoot(item);
        item.insertToDocument();

        let itemRoot = document.getElementById(item.getId());
        itemRoot.dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);
        expect(listener.actionPerformed.mock.calls[0][0].getSource()).toBe(item);
        expect(listener.actionPerformed.mock.calls[0][0].getActionCommand()).toBe("run-command");

        item.setEnable(false);
        itemRoot.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);

        let passiveItem = new MenuItem();
        let passiveListener = {
            actionPerformed: vi.fn()
        };
        passiveItem.addActionListener(passiveListener);
        appendRoot(passiveItem);
        passiveItem.insertToDocument();

        document
            .getElementById(passiveItem.getId())
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(passiveListener.actionPerformed).not.toHaveBeenCalled();
    });

});
