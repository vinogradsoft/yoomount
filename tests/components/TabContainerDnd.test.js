// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import TabbedPane from "../../src/components/TabbedPane.js";
import TabContainer from "../../src/components/TabContainer.js";
import TabContainerDropZone from "../../src/dnd2/TabContainerDropZone.js";
import {TABBED_PANE_MOVE_TAB} from "../../src/components/TabbedPaneIntentNames.js";

vi.unmock("../../src/components/ui/TabContainerUI.js");
vi.unmock("../../src/components/ui/TabUI.js");

function createTabContainerWithTabs() {
    let tabContainer = new TabContainer();
    let first = tabContainer.addTab(null, {
        title: "Alpha",
        select: false
    });
    let second = tabContainer.addTab(null, {
        title: "Bravo",
        select: false
    });
    let third = tabContainer.addTab(null, {
        title: "Charlie"
    });
    return {
        tabContainer,
        first,
        second,
        third
    };
}

function getTabDomOrder(tabContainer) {
    let target = tabContainer.getRoleTarget("tabs");
    return Array.from(target.children)
        .filter((element) => element.getAttribute("data-ym-role") === "tab-root")
        .map((element) => element.getAttribute("data-ym-context-id"));
}

describe("TabContainer DnD", () => {

    it("reorders tabs by public index API and mirrors the DOM order", () => {
        let {tabContainer, first, second, third} = createTabContainerWithTabs();

        expect(tabContainer.getSelectedTabId()).toBe(third.tabId);

        expect(tabContainer.moveTabToIndex(third.tabId, 0)).toBe(true);

        expect(tabContainer.getTabs().map((tab) => tabContainer.getTabContextId(tab))).toEqual([
            third.tabId,
            first.tabId,
            second.tabId
        ]);
        expect(getTabDomOrder(tabContainer)).toEqual([
            third.tabId,
            first.tabId,
            second.tabId
        ]);
        expect(tabContainer.getSelectedTabId()).toBe(third.tabId);
        expect(tabContainer.getSelectedTabIndex()).toBe(0);
    });

    it("registers a horizontal tab dropzone and draggable tab roots", () => {
        let {tabContainer, first} = createTabContainerWithTabs();
        let engine = tabContainer.getUI().getDragEngine();
        let dropzone = tabContainer.getRoleTarget("tabs");
        let context = engine.contexts.get(dropzone);

        expect(context).toBeTruthy();
        expect(context.role).toBe("tabs");
        expect(context.dropzoneSettings.getDirection()).toBe("horizontal");
        expect(tabContainer.getTabById(first.tabId).draggableFormat).toBe("tab-root");

        engine.unregister(tabContainer);
        tabContainer.getTabs().forEach((tab) => engine.unregister(tab));
    });

    it("uses same-container tab reorder semantics in the dropzone program", () => {
        let {tabContainer, first, second, third} = createTabContainerWithTabs();
        let program = new TabContainerDropZone();
        let dragged = tabContainer.getTabById(first.tabId);

        expect(program.getAcceptable()).toEqual(["Tab"]);
        expect(program.dropCondition(
            dragged,
            tabContainer,
            0,
            "tabs",
            tabContainer,
            2,
            "tabs"
        )).toBe(true);
        expect(program.drop(
            dragged,
            tabContainer,
            0,
            "tabs",
            tabContainer,
            2,
            "tabs"
        )).toBe(true);
        expect(tabContainer.getTabs().map((tab) => tabContainer.getTabContextId(tab))).toEqual([
            second.tabId,
            third.tabId,
            first.tabId
        ]);
    });

    it("routes tab DnD reorder through the root TabbedPane api when available", () => {
        let tabbedPane = new TabbedPane();
        let first = tabbedPane.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-bravo",
            title: "Bravo",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-charlie",
            title: "Charlie"
        });
        let tabContainer = tabbedPane.getTabContainer();
        let program = new TabContainerDropZone();
        let dragged = tabContainer.getTabById(first.contextId);
        let requestSpy = vi.spyOn(tabbedPane, "requestMoveContextToIndex");
        let moveSpy = vi.spyOn(tabbedPane, "moveContextToIndex");
        let syncSpy = vi.spyOn(tabbedPane, "syncContentHost");

        requestSpy.mockClear();
        moveSpy.mockClear();
        syncSpy.mockClear();

        expect(program.drop(
            dragged,
            tabContainer,
            0,
            "tabs",
            tabContainer,
            2,
            "tabs"
        )).toBe(true);
        expect(requestSpy).toHaveBeenCalledWith("ctx-alpha", 2);
        expect(moveSpy).toHaveBeenCalledWith("ctx-alpha", 2);
        expect(syncSpy).toHaveBeenCalled();
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-bravo",
            "ctx-charlie",
            "ctx-alpha"
        ]);
    });

    it("routes tab DnD reorder through a semantic command when a sender is available", () => {
        let tabbedPane = new TabbedPane();
        let sent = [];
        let first = tabbedPane.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-bravo",
            title: "Bravo",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-charlie",
            title: "Charlie"
        });
        tabbedPane.setRuntimeContract({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs",
            room: "workspace.tabs"
        });
        tabbedPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });
        let tabContainer = tabbedPane.getTabContainer();
        let program = new TabContainerDropZone();
        let dragged = tabContainer.getTabById(first.contextId);
        let moveSpy = vi.spyOn(tabbedPane, "moveContextToIndex");

        moveSpy.mockClear();

        expect(program.drop(
            dragged,
            tabContainer,
            0,
            "tabs",
            tabContainer,
            2,
            "tabs"
        )).toBe(true);

        expect(moveSpy).not.toHaveBeenCalled();
        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha",
            "ctx-bravo",
            "ctx-charlie"
        ]);
        expect(sent).toHaveLength(1);
        expect(sent[0].body).toMatchObject({
            name: TABBED_PANE_MOVE_TAB,
            meta: {
                target: {
                    pluginId: "WorkspaceTabs",
                    instanceId: "workspaceTabs"
                },
                contextId: "ctx-alpha",
                toIndex: 2
            }
        });
    });

    it("exposes root TabbedPane context reorder by index", () => {
        let tabbedPane = new TabbedPane();
        tabbedPane.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-bravo",
            title: "Bravo",
            select: false
        });
        tabbedPane.openContext({
            contextId: "ctx-charlie",
            title: "Charlie"
        });

        expect(tabbedPane.getActiveContextId()).toBe("ctx-charlie");

        expect(tabbedPane.moveContextToIndex("ctx-charlie", 0)).toBe(true);

        expect(tabbedPane.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-charlie",
            "ctx-alpha",
            "ctx-bravo"
        ]);
        expect(tabbedPane.getActiveContextId()).toBe("ctx-charlie");
    });

});
