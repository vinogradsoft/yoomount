import {describe, expect, it} from "vitest";
import TabContainer from "../../src/components/TabContainer.js";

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

    it("updates tab state through the canonical update API and clears DnD lifecycle on removal", () => {
        let tabContainer = new TabContainer();
        let added = tabContainer.addTab(null, {
            title: "Alpha",
            dndSourceSpec: {id: "source-alpha"},
            dndTargetSpec: {id: "target-alpha"}
        });

        expect(tabContainer.updateTabById(added.tabId, {
            title: "Alpha*",
            icon: "icon-alpha*",
            closable: false,
            dirty: true,
            tooltip: "Updated alpha",
            contextData: {version: 2},
            dndSourceSpec: {id: "source-alpha-updated"},
            dndTargetSpec: {id: "target-alpha-updated"}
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
        expect(tabContainer.getTabDnDBehavior().getTabSourceSpec(added.tabId)).toEqual({id: "source-alpha-updated"});
        expect(tabContainer.getTabDnDBehavior().getTabTargetSpec(added.tabId)).toEqual({id: "target-alpha-updated"});

        let removed = tabContainer.removeTabById(added.tabId);

        expect(removed.getDnDBehavior()).toBe(null);
        expect(tabContainer.getTabDnDBehavior().getTabSourceSpec(added.tabId)).toBe(null);
        expect(tabContainer.getTabDnDBehavior().getTabTargetSpec(added.tabId)).toBe(null);
        expect(tabContainer.countTabs()).toBe(0);
        expect(tabContainer.getSelectedTabIndex()).toBe(-1);
    });

});
