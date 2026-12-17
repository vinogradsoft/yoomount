// @vitest-environment jsdom

import {afterEach, describe, expect, it, vi} from "vitest";
import MenuBar from "../../src/components/MenuBar.js";
import MenuItem from "../../src/components/MenuItem.js";
import PopUpMenu from "../../src/components/PopUpMenu.js";
import TopBar from "../../src/components/TopBar.js";
import TabContainer from "../../src/components/TabContainer.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import {createRoleTemplate} from "../../src/components/ui/RoleTemplate.js";

vi.unmock("../../src/components/ui/TabUI.js");
vi.unmock("../../src/components/ui/TabContainerUI.js");

let mounted = [];
afterEach(() => {
    for (let component of mounted.reverse()) component.removeFromDocument();
    mounted = [];
    document.body.innerHTML = "";
});

function mount(component) {
    document.body.append(component.getHtml().get());
    component.insertToDocument();
    mounted.push(component);
}

function rebuild(component) {
    component.setRoleTemplate(createRoleTemplate({...component.getUI().getBuiltinRoleTemplate()}));
}

describe("template rebuild state projection", () => {
    it("keeps inactive tab content hidden and preserves children without lifecycle events", () => {
        let tabs = new TabbedPane();
        let inactive = new MenuBar();
        inactive.createMenuItems({menus: [{path: "Old/Open", command: "open"}]});
        tabs.openContext({contextId: "a", title: "A", content: inactive});
        tabs.openContext({contextId: "b", title: "B", content: new TopBar()});
        tabs.selectContext("b");
        mount(tabs);
        let child = inactive.getMenuEntryByPath("Old");
        let oldChild = child.getHtml().get();
        let lifecycle = {insert: vi.fn(), remove: vi.fn(), componentHidden: vi.fn(), componentVisible: vi.fn()};
        inactive.addDocumentChangedListener(lifecycle);
        inactive.addComponentChangeListener(lifecycle);
        child.addDocumentChangedListener(lifecycle);
        let oldRoot = inactive.getHtml().get();

        rebuild(inactive);

        expect(inactive.getHtml().get()).not.toBe(oldRoot);
        expect(inactive.isVisible()).toBe(false);
        expect(inactive.getHtml().get().style.display).toBe("none");
        expect(child.getHtml().get()).toBe(oldChild);
        expect(child.getParent()).toBe(inactive);
        for (let callback of Object.values(lifecycle)) expect(callback).not.toHaveBeenCalled();
        tabs.selectContext("a");
        expect(inactive.getHtml().get().style.display).toBe("");
    });

    it("preserves hidden state while rebuilding a detached component", () => {
        let component = new TopBar();
        component.setVisible(false);
        rebuild(component);
        expect(component.getHtml().get().style.display).toBe("none");
        mount(component);
        expect(component.getHtml().get().style.display).toBe("none");
        component.setVisible(true);
        expect(component.getHtml().get().style.display).toBe("");
    });

    it("reprojects menu item properties and the submenu arrow without changing commands", () => {
        let item = new MenuItem();
        item.setLabel("Open");
        item.setIcon('<svg data-icon="open"></svg>');
        item.setLabelInfo("Ctrl+O");
        item.setActionCommand("open");
        let listener = {actionPerformed: vi.fn()};
        item.addActionListener(listener);
        mount(item);
        let iconMarkup = item.getRoleTarget("icon").innerHTML;

        for (let i = 0; i < 2; i++) {
            rebuild(item);
            expect(item.getRoleTarget("label").textContent).toBe("Open");
            expect(item.getRoleTarget("info").textContent).toBe("Ctrl+O");
            expect(item.getRoleTarget("icon").innerHTML).toBe(iconMarkup);
            item.getHtml().get().click();
            expect(listener.actionPerformed).toHaveBeenCalledTimes(i + 1);
            expect(listener.actionPerformed.mock.lastCall[0].getActionCommand()).toBe("open");
        }
        item.setMenu(new PopUpMenu());
        rebuild(item);
        expect(item.getRoleTarget("info").textContent).toBe("›");
        item.setMenu(null);
        expect(item.getRoleTarget("info").textContent).toBe("Ctrl+O");
    });

    it("keeps custom menu content and input state across rebuild and model changes", () => {
        let item = new MenuItem();
        item.setLabel("Fallback");
        mount(item);
        let content = new TopBar();
        let input = document.createElement("input");
        input.value = "edited";
        content.getHtml().get().append(input);
        item.addTo("label", content);
        let root = content.getHtml().get();

        rebuild(item);
        item.setSelected(true);
        item.setEnable(false);

        expect(item.getRoleTarget("label").firstElementChild).toBe(root);
        expect(root.firstElementChild).toBe(input);
        expect(input.value).toBe("edited");
        expect(item.getHtml().get().getAttribute("aria-disabled")).toBe("true");
    });

    it("rebinds tab context and overflow controls, cleans old roots and survives invalid templates", () => {
        let tabs = new TabContainer();
        tabs.addTab({id: "a", title: "A"});
        tabs.addTab({id: "b", title: "B", select: false});
        mount(tabs);
        let select = vi.spyOn(tabs, "requestSelectTabById");
        let firstTab = tabs.getHtml().get().querySelector('[data-ym-context-id="a"]');
        let lifecycle = {insert: vi.fn(), remove: vi.fn()};
        tabs.addDocumentChangedListener(lifecycle);

        for (let i = 0; i < 2; i++) {
            let oldRoot = tabs.getHtml().get();
            rebuild(tabs);
            let root = tabs.getHtml().get();
            expect(root).not.toBe(oldRoot);
            expect(root.querySelector('[data-ym-context-id="a"]')).toBe(firstTab);
            expect(oldRoot.querySelector('[data-ym-role="tabs-overflow-trigger"]')).toBe(null);
            expect(root.querySelectorAll('[data-ym-role="tabs-overflow-trigger"]')).toHaveLength(1);
            firstTab.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true}));
            expect(document.querySelectorAll('[data-ym-tab-context-menu="true"]')).toHaveLength(1);
            document.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true}));
            select.mockClear();
            root.querySelector('[data-ym-context-id="b"]').click();
            expect(select).toHaveBeenCalledTimes(1);
        }
        let root = tabs.getHtml().get();
        expect(() => tabs.setRoleTemplate(createRoleTemplate({
            html: '<div></div>', requiredRoles: ['tabs-list']
        }))).toThrow();
        expect(tabs.getHtml().get()).toBe(root);
        expect(root.querySelector('[data-ym-role="tabs-list"]').contains(firstTab)).toBe(true);
        firstTab.dispatchEvent(new MouseEvent("contextmenu", {bubbles: true, cancelable: true}));
        expect(document.querySelectorAll('[data-ym-tab-context-menu="true"]')).toHaveLength(1);
        expect(lifecycle.insert).not.toHaveBeenCalled();
        expect(lifecycle.remove).not.toHaveBeenCalled();
        tabs.removeFromDocument();
        expect(document.querySelector('[data-ym-tab-context-menu="true"]')).toBe(null);
        expect(root.querySelector('[data-ym-role="tabs-overflow-trigger"]')).toBe(null);
    });
});
