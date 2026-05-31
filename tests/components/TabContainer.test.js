import {describe, expect, it, vi} from "vitest";
import Container from "../../src/components/Container.js";
import Tab from "../../src/components/Tab.js";
import TabContainer from "../../src/components/TabContainer.js";
import {
    TABBED_PANE_CLOSE_MODE_CLOSABLE,
    TABBED_PANE_CLOSE_MODE_LOCKED
} from "../../src/components/TabbedPaneCloseModes.js";
import {createContainerUiStub} from "../support/componentUiStubs.js";

class UtilityChild extends Container {

    constructor() {
        super();
        this.setUI(createContainerUiStub());
    }

}

function getLabels(tabContainer) {
    return tabContainer.getTabs().map((tab) => tab.getLabel());
}

describe("TabContainer", () => {

    it("owns tab creation state and descriptors through addTab", () => {
        let tabContainer = new TabContainer();

        let first = tabContainer.addTab(null, {
            title: "Alpha",
            icon: "icon-alpha",
            closable: false,
            dirty: true,
            tooltip: "Alpha tip",
            contextData: {kind: "doc"}
        });
        let second = tabContainer.addTab(null, {
            title: "Beta",
            select: false
        });

        expect(tabContainer.countTabs()).toBe(2);
        expect(first.index).toBe(0);
        expect(second.index).toBe(1);
        expect(tabContainer.getSelectedTabId()).toBe(first.tabId);
        expect(getLabels(tabContainer)).toEqual(["Alpha", "Beta"]);
        expect(tabContainer.getTabDescriptors()).toEqual([
            {
                contextId: first.tabId,
                label: "Alpha",
                icon: "icon-alpha",
                active: true,
                disabled: false,
                closable: false,
                dirty: true,
                tooltip: "Alpha tip",
                contextData: {kind: "doc"}
            },
            {
                contextId: second.tabId,
                label: "Beta",
                icon: null,
                active: false,
                disabled: false,
                closable: true,
                dirty: false,
                tooltip: "Beta",
                contextData: {}
            }
        ]);
    });

    it("creates tabs from developer-facing config objects without dropping identity", () => {
        let tabContainer = new TabContainer();

        let first = tabContainer.addTab({
            contextId: "ctx-alpha",
            title: "Alpha",
            icon: "icon-alpha",
            tooltip: "Alpha tip",
            contextData: {kind: "doc"}
        });
        let second = tabContainer.addTab({
            id: "ctx-beta",
            title: "Beta",
            select: false
        });

        expect(first.tabId).toBe("ctx-alpha");
        expect(second.tabId).toBe("ctx-beta");
        expect(tabContainer.getSelectedTabId()).toBe("ctx-alpha");
        expect(getLabels(tabContainer)).toEqual(["Alpha", "Beta"]);
        expect(tabContainer.getTabDescriptors()).toEqual([
            {
                contextId: "ctx-alpha",
                label: "Alpha",
                icon: "icon-alpha",
                active: true,
                disabled: false,
                closable: true,
                dirty: false,
                tooltip: "Alpha tip",
                contextData: {kind: "doc"}
            },
            {
                contextId: "ctx-beta",
                label: "Beta",
                icon: null,
                active: false,
                disabled: false,
                closable: true,
                dirty: false,
                tooltip: "Beta",
                contextData: {}
            }
        ]);
    });

    it("lets explicit addTab options override config-object defaults", () => {
        let tabContainer = new TabContainer();

        let created = tabContainer.addTab({
            id: "config-id",
            title: "Config title",
            tooltip: "Config tooltip"
        }, {
            id: "option-id",
            title: "Option title"
        });

        expect(created.tabId).toBe("option-id");
        expect(getLabels(tabContainer)).toEqual(["Option title"]);
        expect(tabContainer.getTabDescriptors()[0].tooltip).toBe("Config tooltip");
    });

    it("keeps an existing Tab identity when options include fallback ids", () => {
        let tabContainer = new TabContainer();
        let tab = new Tab();

        tab.setId("owned-tab");

        let created = tabContainer.addTab(tab, {
            id: "ignored-id",
            title: "Owned"
        });

        expect(created.tabId).toBe("owned-tab");
        expect(tabContainer.getTabById("owned-tab")).toBe(tab);
        expect(getLabels(tabContainer)).toEqual(["Owned"]);
    });

    it("delegates user-facing selection requests through an optional owner handler", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab({id: "ctx-a", title: "Alpha"});
        let second = tabContainer.addTab({id: "ctx-b", title: "Beta", select: false});
        let requested = [];

        tabContainer.setSelectionRequestHandler((tabId) => {
            requested.push(tabId);
            return true;
        });

        expect(tabContainer.requestSelectTabById(second.tabId)).toBe(true);
        expect(requested).toEqual(["ctx-b"]);
        expect(tabContainer.getSelectedTabId()).toBe(first.tabId);

        expect(tabContainer.setSelectionRequestHandler(null)).toBe(true);
        expect(tabContainer.requestSelectTabById(second.tabId)).toBe(true);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
    });

    it("delegates user-facing close requests through an optional owner handler", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab({id: "ctx-a", title: "Alpha"});
        let second = tabContainer.addTab({id: "ctx-b", title: "Beta", select: false});
        let requested = [];

        tabContainer.setCloseRequestHandler((tabId) => {
            requested.push(tabId);
            return true;
        });

        expect(tabContainer.requestCloseTabById(second.tabId)).toBe(true);
        expect(requested).toEqual(["ctx-b"]);
        expect(tabContainer.hasTab(second.tabId)).toBe(true);

        expect(tabContainer.setCloseRequestHandler(null)).toBe(true);
        expect(tabContainer.requestCloseTabById(second.tabId)).toBe(true);
        expect(tabContainer.hasTab(second.tabId)).toBe(false);
        expect(tabContainer.hasTab(first.tabId)).toBe(true);
    });

    it("applies close mode as an owner policy without rewriting per-tab closable state", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab({id: "ctx-a", title: "Alpha"});
        let second = tabContainer.addTab({id: "ctx-b", title: "Beta", closable: false, select: false});
        let closeHandler = vi.fn(() => true);

        tabContainer.setCloseRequestHandler(closeHandler);

        expect(tabContainer.getCloseMode()).toBe(TABBED_PANE_CLOSE_MODE_CLOSABLE);
        expect(tabContainer.isTabClosable(first.tabId)).toBe(true);
        expect(tabContainer.isTabClosable(second.tabId)).toBe(false);

        expect(tabContainer.setCloseMode(TABBED_PANE_CLOSE_MODE_LOCKED)).toBe(true);
        expect(tabContainer.getTabDescriptors()).toMatchObject([
            {contextId: "ctx-a", closable: false},
            {contextId: "ctx-b", closable: false}
        ]);
        expect(tabContainer.getTabDescriptors({effectiveClosable: false})).toMatchObject([
            {contextId: "ctx-a", closable: true},
            {contextId: "ctx-b", closable: false}
        ]);
        expect(tabContainer.requestCloseTabById(first.tabId)).toBe(false);
        expect(closeHandler).not.toHaveBeenCalled();
        expect(tabContainer.hasTab(first.tabId)).toBe(true);

        expect(tabContainer.setCloseMode(TABBED_PANE_CLOSE_MODE_CLOSABLE)).toBe(true);
        expect(tabContainer.isTabClosable(first.tabId)).toBe(true);
        expect(tabContainer.requestCloseTabById(first.tabId)).toBe(true);
        expect(closeHandler).toHaveBeenCalledWith("ctx-a");
    });

    it("refuses to select disabled tabs and keeps canonical selection owner in the container", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "Alpha"});
        let second = tabContainer.addTab(null, {title: "Beta", select: false});

        expect(tabContainer.addDisabledTabIds([second.tabId])).toBe(true);
        expect(tabContainer.selectTabById(second.tabId)).toBe(false);
        expect(tabContainer.getSelectedTabId()).toBe(first.tabId);

        expect(tabContainer.removeDisabledTabIds([second.tabId])).toBe(true);
        expect(tabContainer.selectTabById(second.tabId)).toBe(true);
        expect(tabContainer.getSelectedTabId()).toBe(second.tabId);
    });

    it("reorders tabs by id while preserving selection by tab identity instead of index", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "Alpha", select: false});
        let second = tabContainer.addTab(null, {title: "Beta", select: false});
        let third = tabContainer.addTab(null, {title: "Gamma"});

        expect(tabContainer.getSelectedTabId()).toBe(third.tabId);

        expect(tabContainer.moveTabById(third.tabId, first.tabId, "before")).toBe(true);
        expect(getLabels(tabContainer)).toEqual(["Gamma", "Alpha", "Beta"]);
        expect(tabContainer.getSelectedTabId()).toBe(third.tabId);
        expect(tabContainer.getSelectedTabIndex()).toBe(0);
        expect(tabContainer.getTabContextId(tabContainer.getTab(2))).toBe(second.tabId);
    });

    it("reorders tabs without moving useful non-tab children", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "Alpha", select: false});
        let second = tabContainer.addTab(null, {title: "Beta", select: false});
        let third = tabContainer.addTab(null, {title: "Gamma"});
        let controls = new UtilityChild();

        tabContainer.addTo("tabHeaderControls", controls);

        expect(tabContainer.moveTabToIndex(first.tabId, 2)).toBe(true);

        expect(tabContainer.getTabs().map((tab) => tabContainer.getTabContextId(tab))).toEqual([
            second.tabId,
            third.tabId,
            first.tabId
        ]);
        expect(tabContainer.getChildrenInRole("tabHeaderControls")).toEqual([controls]);
        expect(tabContainer.getChildComponents()[3]).toBe(controls);
    });

    it("updates tab state through the canonical update API and clears removal state by tab identity", () => {
        let tabContainer = new TabContainer();
        let added = tabContainer.addTab(null, {
            title: "Alpha"
        });

        expect(tabContainer.updateTabById(added.tabId, {
            title: "Alpha*",
            icon: "icon-alpha*",
            closable: false,
            dirty: true,
            tooltip: "Updated alpha",
            contextData: {version: 2}
        })).toBe(true);

        expect(tabContainer.getTabDescriptors()).toEqual([
            {
                contextId: added.tabId,
                label: "Alpha*",
                icon: "icon-alpha*",
                active: true,
                disabled: false,
                closable: false,
                dirty: true,
                tooltip: "Updated alpha",
                contextData: {version: 2}
            }
        ]);

        let removed = tabContainer.removeTabById(added.tabId);

        expect(removed.getId()).toBe(added.tabId);
        expect(tabContainer.countTabs()).toBe(0);
        expect(tabContainer.getSelectedTabIndex()).toBe(-1);
    });

});
