// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import TabbedPane from "../../src/components/TabbedPane.js";
import TabContainer from "../../src/components/TabContainer.js";
import SplitPane from "../../src/components/SplitPane.js";
import EditorShell from "../../src/components/EditorShell.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import TabContainerDropZone from "../../src/dnd2/TabContainerDropZone.js";
import TabbedPaneSplitDropZone from "../../src/dnd2/TabbedPaneSplitDropZone.js";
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

function setElementRect(element, rect) {
    element.getBoundingClientRect = () => ({
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height
    });
}

function getSplitPanePane(root, paneId) {
    return root.querySelector(`[data-ym-role="split-pane-pane"][data-ym-pane-id="${paneId}"]`);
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

    it("preserves the target tab strip position from the mounted ghost before drop", () => {
        let {tabContainer, first} = createTabContainerWithTabs();
        let program = new TabContainerDropZone();
        let dragged = tabContainer.getTabById(first.tabId);
        let tabStrip = tabContainer.getRoleTarget("tabs");
        let ghost = document.createElement("div");
        let preserveSpy = vi.spyOn(tabContainer.getUI(), "preserveOverflowTabPositionOnNextRefresh")
            .mockReturnValue(true);

        tabStrip.appendChild(ghost);
        setElementRect(tabStrip, {
            left: 10,
            right: 250,
            top: 0,
            bottom: 24,
            width: 240,
            height: 24
        });
        setElementRect(ghost, {
            left: 58,
            right: 138,
            top: 0,
            bottom: 24,
            width: 80,
            height: 24
        });

        expect(program.prepareDrop(
            dragged,
            tabContainer,
            0,
            "tabs",
            tabContainer,
            1,
            "tabs",
            {
                tabs: ghost,
                draggable: ghost
            }
        )).toBe(true);

        expect(preserveSpy).toHaveBeenCalledWith(tabContainer, first.tabId, 48, 1);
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

    it("moves tabs between adjacent tabbed pane groups through the root split pane api", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let hosted = new SplitPane();
        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            content: hosted
        });
        workspace.openContext({
            contextId: "ctx-bravo",
            title: "Bravo",
            select: false
        });
        preview.openContext({
            contextId: "ctx-preview",
            title: "Preview"
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let program = new TabContainerDropZone();
        let sourceContainer = workspace.getTabContainer();
        let targetContainer = preview.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha");
        let requestSpy = vi.spyOn(workspace, "requestMoveContextToAdjacentGroup");
        let preserveScrollSpy = vi.spyOn(sourceContainer.getUI(), "preserveOverflowScrollOnNextRefresh");

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            targetContainer,
            0,
            "tabs"
        )).toBe(true);
        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            targetContainer,
            0,
            "tabs"
        )).toBe(true);

        expect(requestSpy).toHaveBeenCalledWith("ctx-alpha", {
            index: 0,
            paneId: "preview",
            select: true
        });
        expect(preserveScrollSpy).toHaveBeenCalledWith(sourceContainer);
        expect(preserveScrollSpy).toHaveBeenCalledWith(targetContainer);
        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-bravo"
        ]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha",
            "ctx-preview"
        ]);
        expect(workspace.getContextComponent("ctx-alpha")).toBe(null);
        expect(preview.getContextComponent("ctx-alpha")).toBe(hosted);
        expect(hosted.getParent()).toBe(preview);
    });

    it("moves tabs by DnD between root and nested split pane tab groups", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let alphaContent = new SplitPane();
        let notesContent = new SplitPane();
        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            content: alphaContent,
            select: false
        });
        workspace.openContext({
            contextId: "ctx-bravo",
            title: "Bravo"
        });
        preview.openContext({
            contextId: "ctx-preview",
            title: "Preview"
        });
        preview.openContext({
            contextId: "ctx-notes",
            title: "Notes",
            content: notesContent,
            select: false
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            orientation: "vertical",
            position: "after"
        });
        let verticalSplitPane = splitPane.getPaneComponents("workspace")[0];
        let lowerGroup = moved.group;
        expect(verticalSplitPane).toBeInstanceOf(SplitPane);
        expect(lowerGroup).toBeInstanceOf(TabbedPane);
        expect(workspace.getParent()).toBe(verticalSplitPane);
        expect(lowerGroup.getParent()).toBe(verticalSplitPane);
        expect(preview.getParent()).toBe(splitPane);

        let program = new TabContainerDropZone();
        let previewContainer = preview.getTabContainer();
        let lowerContainer = lowerGroup.getTabContainer();
        let notesTab = previewContainer.getTabById("ctx-notes");
        let previewRequestSpy = vi.spyOn(preview, "requestMoveContextToAdjacentGroup");

        expect(program.dropCondition(
            notesTab,
            previewContainer,
            1,
            "tabs",
            lowerContainer,
            1,
            "tabs"
        )).toBe(true);
        expect(program.drop(
            notesTab,
            previewContainer,
            1,
            "tabs",
            lowerContainer,
            1,
            "tabs"
        )).toBe(true);
        expect(previewRequestSpy).toHaveBeenCalledWith("ctx-notes", {
            index: 1,
            paneId: "workspace-split",
            select: true,
            targetTabbedPane: lowerGroup
        });
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-preview"
        ]);
        expect(lowerGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha",
            "ctx-notes"
        ]);
        expect(lowerGroup.getContextComponent("ctx-notes")).toBe(notesContent);
        expect(notesContent.getParent()).toBe(lowerGroup);

        let alphaTab = lowerContainer.getTabById("ctx-alpha");
        let lowerRequestSpy = vi.spyOn(lowerGroup, "requestMoveContextToAdjacentGroup");
        expect(program.dropCondition(
            alphaTab,
            lowerContainer,
            0,
            "tabs",
            previewContainer,
            1,
            "tabs"
        )).toBe(true);
        expect(program.drop(
            alphaTab,
            lowerContainer,
            0,
            "tabs",
            previewContainer,
            1,
            "tabs"
        )).toBe(true);
        expect(lowerRequestSpy).toHaveBeenCalledWith("ctx-alpha", {
            index: 1,
            paneId: "preview",
            select: true,
            targetTabbedPane: preview
        });
        expect(lowerGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-notes"
        ]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-preview",
            "ctx-alpha"
        ]);
        expect(preview.getContextComponent("ctx-alpha")).toBe(alphaContent);
        expect(alphaContent.getParent()).toBe(preview);
    });

    it("moves tabs by DnD from an upper nested group into its lower sibling", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let alphaContent = new SplitPane();
        let bravoContent = new SplitPane();
        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            content: alphaContent,
            select: false
        });
        workspace.openContext({
            contextId: "ctx-bravo",
            title: "Bravo",
            content: bravoContent
        });
        workspace.openContext({
            contextId: "ctx-charlie",
            title: "Charlie",
            select: false
        });
        preview.openContext({
            contextId: "ctx-preview",
            title: "Preview"
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            orientation: "vertical",
            position: "after"
        });
        let verticalSplitPane = splitPane.getPaneComponents("workspace")[0];
        let lowerGroup = moved.group;
        expect(verticalSplitPane).toBeInstanceOf(SplitPane);
        expect(workspace.getParent()).toBe(verticalSplitPane);
        expect(lowerGroup.getParent()).toBe(verticalSplitPane);

        let program = new TabContainerDropZone();
        let upperContainer = workspace.getTabContainer();
        let lowerContainer = lowerGroup.getTabContainer();
        let bravoTab = upperContainer.getTabById("ctx-bravo");
        let upperRequestSpy = vi.spyOn(workspace, "requestMoveContextToAdjacentGroup");

        expect(program.dropCondition(
            bravoTab,
            upperContainer,
            0,
            "tabs",
            lowerContainer,
            1,
            "tabs"
        )).toBe(true);
        expect(program.drop(
            bravoTab,
            upperContainer,
            0,
            "tabs",
            lowerContainer,
            1,
            "tabs"
        )).toBe(true);

        expect(upperRequestSpy).toHaveBeenCalledWith("ctx-bravo", {
            index: 1,
            paneId: "workspace-split",
            select: true
        });
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-charlie"
        ]);
        expect(lowerGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha",
            "ctx-bravo"
        ]);
        expect(lowerGroup.getContextComponent("ctx-bravo")).toBe(bravoContent);
        expect(bravoContent.getParent()).toBe(lowerGroup);
    });

    it("drops a duplicate split sibling by closing the incoming context", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let sourceContent = new SplitPane();
        let existingContent = new SplitPane();
        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            contextData: {
                resourceUri: "dev://shared.md"
            },
            content: sourceContent
        });
        preview.openContext({
            contextId: "ctx-alpha-split",
            title: "Alpha",
            contextData: {
                resourceUri: "dev://shared.md"
            },
            content: existingContent
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let program = new TabContainerDropZone();
        let sourceContainer = workspace.getTabContainer();
        let targetContainer = preview.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha");

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            targetContainer,
            0,
            "tabs"
        )).toBe(true);
        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            targetContainer,
            0,
            "tabs"
        )).toBe(true);

        expect(workspace.getParent()).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["preview"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha-split"
        ]);
        expect(preview.getContextComponent("ctx-alpha-split")).toBe(existingContent);
        expect(sourceContent.getParent()).toBe(null);
    });

    it("removes the source tab group when DnD moves its last tab into another group", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha"
        });
        preview.openContext({
            contextId: "ctx-preview",
            title: "Preview"
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let program = new TabContainerDropZone();
        let sourceContainer = workspace.getTabContainer();
        let targetContainer = preview.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha");

        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            targetContainer,
            1,
            "tabs"
        )).toBe(true);

        expect(workspace.getParent()).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["preview"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-preview",
            "ctx-alpha"
        ]);
    });

    it("registers a newly split tab group dropzone before the next drag starts", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();

        workspace.openContext({contextId: "ctx-alpha", title: "Alpha"});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        document.body.appendChild(splitPane.getHtml().get());
        splitPane.insertToDocument();

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            paneId: "left",
            position: "before"
        });
        let targetContainer = moved.group.getTabContainer();
        let engine = splitPane.getUI().getDragEngine();
        let targetDropzone = targetContainer.getRoleTarget("tabs");
        let program = new TabContainerDropZone();
        let dragged = workspace.getTabContainer().getTabById("ctx-bravo");

        expect(targetContainer.getParent()).toBe(moved.group);
        expect(moved.group.getParent()).toBe(splitPane);
        expect(engine.contexts.get(targetDropzone)).toBeTruthy();
        expect(program.dropCondition(
            dragged,
            workspace.getTabContainer(),
            0,
            "tabs",
            targetContainer,
            1,
            "tabs"
        )).toBe(true);

        engine.unregisterFrame(splitPane);
        engine.unregister(splitPane);
        engine.unregister(workspace.getTabContainer());
        engine.unregister(targetContainer);
        workspace.getTabContainer().getTabs().forEach((tab) => engine.unregister(tab));
        targetContainer.getTabs().forEach((tab) => engine.unregister(tab));
        splitPane.removeFromDocument();
        document.body.innerHTML = "";
    });

    it("re-registers tab drag handles after a dom-preserved split group reparent", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let preservedContent = new SplitPane();
        preservedContent.shouldPreserveDomOnReparent = () => true;

        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            content: preservedContent,
            select: false
        });
        workspace.openContext({
            contextId: "ctx-bravo",
            title: "Bravo"
        });
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        document.body.appendChild(splitPane.getHtml().get());
        splitPane.insertToDocument();

        let bravoTab = workspace.getTabContainer().getTabById("ctx-bravo");
        expect(bravoTab.draggableElement).toBe(document.getElementById(bravoTab.getId()));

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            orientation: "vertical",
            position: "after"
        });
        let currentBravoElement = document.getElementById(bravoTab.getId());

        expect(moved.group).toBeInstanceOf(TabbedPane);
        expect(currentBravoElement).toBeInstanceOf(Element);
        expect(bravoTab.draggableElement).toBe(currentBravoElement);
        expect(bravoTab.draghandleElements.length).toBeGreaterThan(0);
        expect(bravoTab.draghandleElements[0].isConnected).toBe(true);

        let engine = splitPane.getUI().getDragEngine();
        engine.unregisterFrame(splitPane);
        engine.unregister(splitPane);
        engine.unregister(workspace.getTabContainer());
        workspace.getTabContainer().getTabs().forEach((tab) => engine.unregister(tab));
        moved.group.getTabContainer().getTabs().forEach((tab) => engine.unregister(tab));
        splitPane.removeFromDocument();
        document.body.innerHTML = "";
    });

    it("preserves a dom-bound split clone when DnD moves it into an adjacent tab group", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let sourceContent = new EditorShell();
        let sourceHost = new ExternalPluginHost();
        let splitContent = new EditorShell();
        let splitHost = new ExternalPluginHost();

        sourceContent.addTo("editor", sourceHost);
        splitContent.addTo("editor", splitHost);
        sourceContent.createSplitView = vi.fn(() => splitContent);
        workspace.openContext({
            contextId: "ctx-alpha",
            title: "Alpha",
            content: sourceContent
        });
        workspace.openContext({
            contextId: "ctx-bravo",
            title: "Bravo",
            select: false
        });
        preview.openContext({
            contextId: "ctx-preview",
            title: "Preview"
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        document.body.appendChild(splitPane.getHtml().get());
        splitPane.insertToDocument();

        expect(workspace.requestSplitContextView("ctx-alpha", {
            paneId: "workspace-split",
            position: "after",
            contextId: "ctx-alpha-split"
        })).toBe(true);

        let splitGroup = splitPane.getPaneComponents("workspace-split")[0];
        let splitContentElement = splitContent.getHtml().get();
        let splitHostElement = splitHost.getHtml().get();
        let lifecycle = {
            insert: vi.fn(),
            remove: vi.fn()
        };
        let hostLifecycle = {
            insert: vi.fn(),
            remove: vi.fn()
        };
        splitContent.addDocumentChangedListener(lifecycle);
        splitHost.addDocumentChangedListener(hostLifecycle);

        expect(splitGroup).toBeInstanceOf(TabbedPane);
        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "preview"]);
        expect(splitGroup.getContextComponent("ctx-alpha-split")).toBe(splitContent);
        expect(splitContentElement.contains(splitHostElement)).toBe(true);
        expect(splitContentElement.isConnected).toBe(true);
        expect(splitHostElement.isConnected).toBe(true);

        let program = new TabContainerDropZone();
        let sourceContainer = splitGroup.getTabContainer();
        let targetContainer = preview.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha-split");

        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            targetContainer,
            1,
            "tabs"
        )).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        expect(splitGroup.getParent()).toBe(null);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-preview",
            "ctx-alpha-split"
        ]);
        expect(preview.getContextComponent("ctx-alpha-split")).toBe(splitContent);
        expect(splitContent.getHtml().get()).toBe(splitContentElement);
        expect(splitHost.getHtml().get()).toBe(splitHostElement);
        expect(splitContentElement.contains(splitHostElement)).toBe(true);
        expect(splitContentElement.isConnected).toBe(true);
        expect(splitHostElement.isConnected).toBe(true);
        expect(lifecycle.remove).not.toHaveBeenCalled();
        expect(lifecycle.insert).not.toHaveBeenCalled();
        expect(hostLifecycle.remove).not.toHaveBeenCalled();
        expect(hostLifecycle.insert).not.toHaveBeenCalled();

        splitPane.removeFromDocument();
        document.body.innerHTML = "";
    });

    it("splits a tab group when a tab is dropped on the workspace edge", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-alpha", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let program = new TabbedPaneSplitDropZone();
        let sourceContainer = workspace.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha");
        let workspaceElement = workspace.getRoleTarget("editor");
        let context = {dropzoneElement: workspaceElement};
        setElementRect(workspaceElement, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 300,
            width: 500,
            height: 300
        });

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 250, clientY: 150}
        )).toBe(false);
        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 490, clientY: 150}
        )).toBe(true);

        expect(program.insertGhost(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            {},
            0,
            context,
            {clientX: 490, clientY: 150}
        )).toBe(true);
        expect(workspaceElement.getAttribute("data-ym-dnd-split-position")).toBe("after");
        expect(program.removeGhostFeedback(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            {},
            context
        )).toBe(true);
        expect(workspaceElement.hasAttribute("data-ym-dnd-split-position")).toBe(false);

        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 490, clientY: 150}
        )).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "preview"]);
        let splitGroup = splitPane.getPaneComponents("workspace-split")[0];
        expect(splitGroup).toBeInstanceOf(TabbedPane);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-bravo"
        ]);
        expect(splitGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha"
        ]);
        expect(splitGroup.getActiveContextId()).toBe("ctx-alpha");
    });

    it("resolves workspace split intent from the nearest edge by default", () => {
        let program = new TabbedPaneSplitDropZone();
        let element = document.createElement("div");
        let context = {dropzoneElement: element};
        setElementRect(element, {
            left: 100,
            right: 500,
            top: 50,
            bottom: 450,
            width: 400,
            height: 400
        });

        expect(program.resolveSplitIntent(context, {clientX: 105, clientY: 250})).toEqual({
            orientation: "horizontal",
            position: "before"
        });
        expect(program.resolveSplitIntent(context, {clientX: 495, clientY: 250})).toEqual({
            orientation: "horizontal",
            position: "after"
        });
        expect(program.resolveSplitIntent(context, {clientX: 300, clientY: 55})).toEqual({
            orientation: "vertical",
            position: "before"
        });
        expect(program.resolveSplitIntent(context, {clientX: 300, clientY: 445})).toEqual({
            orientation: "vertical",
            position: "after"
        });
        expect(program.resolveSplitIntent(context, {clientX: 300, clientY: 250})).toBe(null);

        expect(program.resolveSplitIntent(context, {clientX: 105, clientY: 55})).toEqual({
            orientation: "horizontal",
            position: "before"
        });
        expect(program.insertGhost(null, null, 0, "tabs", null, 0, "workspace", {}, 0, context, {
            clientX: 105,
            clientY: 55
        })).toBe(true);
        expect(element.getAttribute("data-ym-dnd-split-position")).toBe("before");
        expect(element.getAttribute("data-ym-dnd-split-orientation")).toBe("horizontal");
    });

    it("splits a tab group adjacent to the workspace edge target group", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-alpha", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let program = new TabbedPaneSplitDropZone();
        let sourceContainer = workspace.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha");
        let previewElement = preview.getRoleTarget("editor");
        let context = {dropzoneElement: previewElement};
        setElementRect(previewElement, {
            left: 500,
            right: 900,
            top: 0,
            bottom: 300,
            width: 400,
            height: 300
        });

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            preview,
            0,
            "workspace",
            context,
            {clientX: 890, clientY: 150}
        )).toBe(true);
        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            preview,
            0,
            "workspace",
            context,
            {clientX: 890, clientY: 150}
        )).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview", "preview-split"]);
        let splitGroup = splitPane.getPaneComponents("preview-split")[0];
        expect(splitGroup).toBeInstanceOf(TabbedPane);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-bravo"
        ]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-preview"
        ]);
        expect(splitGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha"
        ]);
    });

    it("keeps workspace split edge detection orientation-aware", () => {
        let program = new TabbedPaneSplitDropZone({orientation: "vertical"});
        let element = document.createElement("div");
        let context = {dropzoneElement: element};
        setElementRect(element, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 400,
            width: 500,
            height: 400
        });

        expect(program.resolveSplitPosition(context, {clientX: 250, clientY: 10})).toBe("before");
        expect(program.resolveSplitPosition(context, {clientX: 250, clientY: 390})).toBe("after");
        expect(program.resolveSplitPosition(context, {clientX: 10, clientY: 200})).toBe(null);

        expect(program.insertGhost(null, null, 0, "tabs", null, 0, "workspace", {}, 0, context, {
            clientX: 250,
            clientY: 390
        })).toBe(true);
        expect(element.getAttribute("data-ym-dnd-split-position")).toBe("after");
        expect(element.getAttribute("data-ym-dnd-split-orientation")).toBe("vertical");
    });

    it("uses the parent split pane orientation for workspace split drops", () => {
        let splitPane = new SplitPane({
            orientation: "vertical",
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-alpha", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let program = new TabbedPaneSplitDropZone({orientation: "auto"});
        let sourceContainer = workspace.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-alpha");
        let workspaceElement = workspace.getRoleTarget("editor");
        let context = {dropzoneElement: workspaceElement};
        setElementRect(workspaceElement, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 400,
            width: 500,
            height: 400
        });

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 490, clientY: 200}
        )).toBe(false);
        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 250, clientY: 390}
        )).toBe(true);

        expect(program.insertGhost(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            {},
            0,
            context,
            {clientX: 250, clientY: 390}
        )).toBe(true);
        expect(workspaceElement.getAttribute("data-ym-dnd-split-position")).toBe("after");
        expect(workspaceElement.getAttribute("data-ym-dnd-split-orientation")).toBe("vertical");

        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 250, clientY: 390}
        )).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "preview"]);
        let splitGroup = splitPane.getPaneComponents("workspace-split")[0];
        expect(splitGroup).toBeInstanceOf(TabbedPane);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-bravo"
        ]);
        expect(splitGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha"
        ]);
    });

    it("keeps DnD workspace splits inside a configured tab group split after closing a sibling group", () => {
        let outerSplitPane = new SplitPane({
            orientation: "horizontal",
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                minSizePx: 160
            }, {
                id: "right-reveal",
                sizePx: 320,
                minSizePx: 0
            }]
        });
        let workspaceSplitPane = new SplitPane({
            orientation: "horizontal",
            collapseSinglePane: false,
            panes: [{
                id: "start",
                minSizePx: 160
            }, {
                id: "end",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-markdown", title: "Markdown", select: false});
        workspace.openContext({contextId: "ctx-overview", title: "Overview"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        outerSplitPane.addTo("workspace", workspaceSplitPane);
        workspaceSplitPane.addTo("start", workspace);
        workspaceSplitPane.addTo("end", preview);

        expect(preview.closeContext("ctx-preview")).toBe(true);
        expect(outerSplitPane.getPaneIds()).toEqual(["left-reveal", "workspace", "right-reveal"]);
        expect(outerSplitPane.getPaneComponents("workspace")).toEqual([workspaceSplitPane]);
        expect(workspaceSplitPane.getPaneIds()).toEqual(["start"]);
        expect(workspace.getParent()).toBe(workspaceSplitPane);

        let program = new TabbedPaneSplitDropZone();
        let sourceContainer = workspace.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-overview");
        let workspaceElement = workspace.getRoleTarget("editor");
        let context = {dropzoneElement: workspaceElement};
        setElementRect(workspaceElement, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 300,
            width: 500,
            height: 300
        });

        expect(program.drop(
            dragged,
            sourceContainer,
            1,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 490, clientY: 150}
        )).toBe(true);

        expect(outerSplitPane.getPaneIds()).toEqual(["left-reveal", "workspace", "right-reveal"]);
        expect(outerSplitPane.hasPane("start-split")).toBe(false);
        expect(outerSplitPane.getPaneComponents("workspace")).toEqual([workspaceSplitPane]);
        expect(workspaceSplitPane.getPaneIds()).toEqual(["start", "start-split"]);
        expect(workspaceSplitPane.getPaneComponents("start")[0]).toBe(workspace);
        let splitGroup = workspaceSplitPane.getPaneComponents("start-split")[0];
        expect(splitGroup).toBeInstanceOf(TabbedPane);
        expect(splitGroup.getParent()).toBe(workspaceSplitPane);
        expect(splitGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-overview"
        ]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-markdown"
        ]);
    });

    it("does not resize an outer sibling pane with the same id as a nested DnD split pane", () => {
        let workspaceSplitPane = new SplitPane({
            orientation: "horizontal",
            collapseSinglePane: false,
            panes: [{
                id: "start",
                sizePx: 700,
                minSizePx: 80
            }, {
                id: "end",
                sizePx: 640,
                minSizePx: 80
            }, {
                id: "end-split",
                sizePx: 520,
                minSizePx: 80
            }]
        });
        let source = new TabbedPane();
        let preview = new TabbedPane();
        let sibling = new TabbedPane();
        source.openContext({contextId: "ctx-markdown", title: "Markdown", select: false});
        source.openContext({contextId: "ctx-notes", title: "Notes"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        sibling.openContext({contextId: "ctx-overview", title: "Overview"});
        workspaceSplitPane.addTo("start", source);
        workspaceSplitPane.addTo("end", preview);
        workspaceSplitPane.addTo("end-split", sibling);
        workspaceSplitPane.transform(workspaceSplitPane);

        let root = workspaceSplitPane.getHtml().get();
        setElementRect(getSplitPanePane(root, "end"), {
            left: 700,
            right: 1340,
            top: 0,
            bottom: 480,
            width: 640,
            height: 480
        });

        let program = new TabbedPaneSplitDropZone();
        let sourceContainer = source.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-notes");
        let previewElement = preview.getRoleTarget("editor");
        let context = {dropzoneElement: previewElement};
        setElementRect(previewElement, {
            left: 700,
            right: 1340,
            top: 0,
            bottom: 480,
            width: 640,
            height: 480
        });

        expect(program.drop(
            dragged,
            sourceContainer,
            1,
            "tabs",
            preview,
            0,
            "workspace",
            context,
            {clientX: 1020, clientY: 470}
        )).toBe(true);

        expect(workspaceSplitPane.getPaneSizePx("start")).toBe(700);
        expect(workspaceSplitPane.getPaneSizePx("end")).toBe(640);
        expect(workspaceSplitPane.getPaneSizePx("end-split")).toBe(520);

        let nestedSplitPane = workspaceSplitPane.getPaneComponents("end")[0];
        expect(nestedSplitPane).toBeInstanceOf(SplitPane);
        expect(nestedSplitPane.getOrientation()).toBe("vertical");
        expect(nestedSplitPane.getPaneIds()).toEqual(["end", "end-split"]);
        expect(nestedSplitPane.getPaneComponents("end")[0]).toBe(preview);
        let nestedGroup = nestedSplitPane.getPaneComponents("end-split")[0];
        expect(nestedGroup).toBeInstanceOf(TabbedPane);
        expect(nestedGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-notes"
        ]);
        expect(sibling.getParent()).toBe(workspaceSplitPane);
        expect(sibling.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-overview"
        ]);
    });

    it("creates a horizontal nested split from the right edge inside a vertical tab group split", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-alpha", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo", select: false});
        workspace.openContext({contextId: "ctx-charlie", title: "Charlie"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        expect(splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            orientation: "vertical",
            position: "after"
        })).toMatchObject({
            contextId: "ctx-alpha",
            paneId: "workspace-split"
        });

        let verticalSplitPane = splitPane.getPaneComponents("workspace")[0];
        expect(verticalSplitPane).toBeInstanceOf(SplitPane);
        expect(verticalSplitPane.getOrientation()).toBe("vertical");
        expect(verticalSplitPane.getPaneComponents("workspace")[0]).toBe(workspace);

        let program = new TabbedPaneSplitDropZone();
        let sourceContainer = workspace.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-bravo");
        let workspaceElement = workspace.getRoleTarget("editor");
        let context = {dropzoneElement: workspaceElement};
        setElementRect(workspaceElement, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 400,
            width: 500,
            height: 400
        });

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 490, clientY: 200}
        )).toBe(true);
        expect(program.insertGhost(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            {},
            0,
            context,
            {clientX: 490, clientY: 200}
        )).toBe(true);
        expect(workspaceElement.getAttribute("data-ym-dnd-split-position")).toBe("after");
        expect(workspaceElement.getAttribute("data-ym-dnd-split-orientation")).toBe("horizontal");

        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            context,
            {clientX: 490, clientY: 200}
        )).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        expect(verticalSplitPane.getPaneIds()).toEqual(["workspace", "workspace-split"]);
        let horizontalSplitPane = verticalSplitPane.getPaneComponents("workspace")[0];
        let lowerGroup = verticalSplitPane.getPaneComponents("workspace-split")[0];
        expect(horizontalSplitPane).toBeInstanceOf(SplitPane);
        expect(horizontalSplitPane.getOrientation()).toBe("horizontal");
        expect(horizontalSplitPane.getPaneComponents("workspace")[0]).toBe(workspace);
        let rightGroup = horizontalSplitPane.getPaneComponents("workspace-split")[0];
        expect(rightGroup).toBeInstanceOf(TabbedPane);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-charlie"
        ]);
        expect(rightGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-bravo"
        ]);
        expect(lowerGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha"
        ]);
    });

    it("collapses a nested split after moving the last tab back to the source group", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-alpha", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo", select: false});
        workspace.openContext({contextId: "ctx-charlie", title: "Charlie"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            orientation: "vertical",
            position: "after"
        });

        let verticalSplitPane = splitPane.getPaneComponents("workspace")[0];
        let splitProgram = new TabbedPaneSplitDropZone();
        let workspaceElement = workspace.getRoleTarget("editor");
        setElementRect(workspaceElement, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 400,
            width: 500,
            height: 400
        });

        expect(splitProgram.drop(
            workspace.getTabContainer().getTabById("ctx-bravo"),
            workspace.getTabContainer(),
            0,
            "tabs",
            workspace,
            0,
            "workspace",
            {dropzoneElement: workspaceElement},
            {clientX: 490, clientY: 200}
        )).toBe(true);

        let horizontalSplitPane = verticalSplitPane.getPaneComponents("workspace")[0];
        let rightGroup = horizontalSplitPane.getPaneComponents("workspace-split")[0];
        expect(horizontalSplitPane).toBeInstanceOf(SplitPane);
        expect(rightGroup).toBeInstanceOf(TabbedPane);

        let transferProgram = new TabContainerDropZone();
        expect(transferProgram.drop(
            rightGroup.getTabContainer().getTabById("ctx-bravo"),
            rightGroup.getTabContainer(),
            0,
            "tabs",
            workspace.getTabContainer(),
            1,
            "tabs"
        )).toBe(true);

        expect(verticalSplitPane.getPaneIds()).toEqual(["workspace", "workspace-split"]);
        expect(verticalSplitPane.getPaneComponents("workspace")[0]).toBe(workspace);
        expect(workspace.getParent()).toBe(verticalSplitPane);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-charlie",
            "ctx-bravo"
        ]);
        expect(verticalSplitPane.getPaneComponents("workspace-split")[0].getContextDescriptors()
            .map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha"
        ]);
    });

    it("splits adjacent to an existing nested tab group from another split branch", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-alpha", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-bravo", title: "Bravo"});
        preview.openContext({contextId: "ctx-preview", title: "Preview", select: false});
        preview.openContext({contextId: "ctx-notes", title: "Notes"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-alpha", {
            orientation: "vertical",
            position: "after"
        });
        let verticalSplitPane = splitPane.getPaneComponents("workspace")[0];
        let lowerGroup = moved.group;
        expect(verticalSplitPane).toBeInstanceOf(SplitPane);
        expect(lowerGroup).toBeInstanceOf(TabbedPane);
        expect(preview.getParent()).toBe(splitPane);
        expect(lowerGroup.getParent()).toBe(verticalSplitPane);

        let program = new TabbedPaneSplitDropZone();
        let sourceContainer = preview.getTabContainer();
        let dragged = sourceContainer.getTabById("ctx-notes");
        let lowerWorkspaceElement = lowerGroup.getRoleTarget("editor");
        let context = {dropzoneElement: lowerWorkspaceElement};
        setElementRect(lowerWorkspaceElement, {
            left: 0,
            right: 500,
            top: 0,
            bottom: 300,
            width: 500,
            height: 300
        });

        expect(program.dropCondition(
            dragged,
            sourceContainer,
            0,
            "tabs",
            lowerGroup,
            0,
            "workspace",
            context,
            {clientX: 250, clientY: 290}
        )).toBe(true);
        expect(program.drop(
            dragged,
            sourceContainer,
            0,
            "tabs",
            lowerGroup,
            0,
            "workspace",
            context,
            {clientX: 250, clientY: 290}
        )).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        expect(verticalSplitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "workspace-split-split"]);
        let newLowerGroup = verticalSplitPane.getPaneComponents("workspace-split-split")[0];
        expect(newLowerGroup).toBeInstanceOf(TabbedPane);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-preview"
        ]);
        expect(lowerGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-alpha"
        ]);
        expect(newLowerGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([
            "ctx-notes"
        ]);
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
