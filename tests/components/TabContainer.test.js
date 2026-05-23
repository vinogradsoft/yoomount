import {describe, expect, it} from "vitest";
import Container from "../../src/components/Container.js";
import TabContainer from "../../src/components/TabContainer.js";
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
        expect(tabContainer.getTab(2).getId()).toBe(second.tabId);
    });

    it("reorders tabs without moving useful non-tab children", () => {
        let tabContainer = new TabContainer();
        let first = tabContainer.addTab(null, {title: "Alpha", select: false});
        let second = tabContainer.addTab(null, {title: "Beta", select: false});
        let third = tabContainer.addTab(null, {title: "Gamma"});
        let controls = new UtilityChild();

        tabContainer.addTo("tabHeaderControls", controls);

        expect(tabContainer.moveTabToIndex(first.tabId, 2)).toBe(true);

        expect(tabContainer.getTabs().map((tab) => tab.getId())).toEqual([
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
