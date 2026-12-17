// @vitest-environment jsdom

import {afterEach, beforeAll, describe, expect, it, vi} from "vitest";

let Tab;
let TabContainer;
let TabbedPane;
let SplitPane;
let Frame;
let EditorShell;
let ExternalPluginHost;

beforeAll(async () => {
    vi.resetModules();
    vi.doUnmock("../../src/components/ui/TabUI.js");
    vi.doUnmock("../../src/components/ui/TabContainerUI.js");
    ({default: Tab} = await import("../../src/components/Tab.js"));
    ({default: TabContainer} = await import("../../src/components/TabContainer.js"));
    ({default: TabbedPane} = await import("../../src/components/TabbedPane.js"));
    ({default: SplitPane} = await import("../../src/components/SplitPane.js"));
    ({default: Frame} = await import("../../src/components/Frame.js"));
    ({default: EditorShell} = await import("../../src/components/EditorShell.js"));
    ({default: ExternalPluginHost} = await import("../../src/components/ExternalPluginHost.js"));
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

function findTabElement(root, contextId) {
    return Array.from(root.querySelectorAll("[data-ym-role=\"tab-root\"]"))
        .find((element) => element.getAttribute("data-ym-context-id") === contextId) || null;
}

function findContextMenuItem(command) {
    return document.querySelector("[data-ym-tab-context-menu-command=\"" + command + "\"]");
}

describe("Tab UI", () => {

    it("renders label, icon and state flags into the actual tab template", () => {
        let tab = new Tab();
        tab.setActionCommand("close-tab");
        tab.setLabel("Alpha");
        tab.setIcon("<svg data-icon=\"alpha\"></svg>");
        tab.setTooltipText("Tooltip A");
        tab.setClosable(false);
        tab.setDirty(true);

        appendRoot(tab);
        tab.transform(tab);

        let root = tab.getHtml().get();
        expect(root.getAttribute("data-ym-state-selected")).toBe(null);
        expect(root.getAttribute("data-ym-state-dirty")).toBe("true");
        expect(root.getAttribute("data-ym-state-closable")).toBe(null);
        expect(root.querySelector("[data-ym-role=\"tab-title\"]").innerHTML).toBe("Alpha");
        expect(root.querySelector("[data-ym-role=\"tab-icon\"]").innerHTML).toContain("data-icon=\"alpha\"");
        let closeTrigger = root.querySelector("[data-ym-role=\"tab-close-trigger\"]");
        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("hidden");
        expect(closeTrigger.style.pointerEvents).toBe("none");
        expect(closeTrigger.getAttribute("aria-hidden")).toBe("true");
        expect(closeTrigger.getAttribute("tabindex")).toBe("-1");
    });

    it("emits action events from the close trigger only when the tab is closable and enabled", () => {
        let tab = new Tab();
        let listener = {
            actionPerformed: vi.fn()
        };
        tab.addActionListener(listener);
        tab.setActionCommand("close-tab");

        appendRoot(tab);
        tab.insertToDocument();
        let root = tab.getHtml().get();

        root
            .querySelector("[data-ym-role=\"tab-close-trigger\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);
        expect(listener.actionPerformed.mock.calls[0][0].getActionCommand()).toBe("close-tab");

        tab.setClosable(false);
        tab.setEnable(false);
        tab.transform(tab);
        root
            .querySelector("[data-ym-role=\"tab-close-trigger\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(listener.actionPerformed).toHaveBeenCalledTimes(1);
    });

});

describe("TabContainer UI", () => {

    it("projects tab ordering into the tabs list element with real child html nodes", () => {
        let tabContainer = new TabContainer();
        appendRoot(tabContainer);

        let first = tabContainer.addTab(null, {title: "One", select: false});
        let second = tabContainer.addTab(null, {title: "Two", select: false});
        let third = tabContainer.insertTab(1, null, {title: "Middle", select: false});

        tabContainer.transform(tabContainer);
        let root = tabContainer.getHtml().get();

        let labels = Array.from(
            root.querySelectorAll("[data-ym-role=\"tab-title\"]")
        ).map((node) => node.textContent);

        expect(first.tabId).toBeTruthy();
        expect(second.tabId).toBeTruthy();
        expect(third.tabId).toBeTruthy();
        expect(labels).toEqual(["One", "Middle", "Two"]);
        expect(findTabElement(root, first.tabId).getAttribute("data-ym-state-selected")).toBe("true");
        expect(findTabElement(root, second.tabId).getAttribute("data-ym-state-selected")).toBe(null);
        expect(findTabElement(root, third.tabId).getAttribute("data-ym-state-selected")).toBe(null);
    });

    it("delegates tab click selection through the request API", () => {
        let tabContainer = new TabContainer();
        let requested = [];

        appendRoot(tabContainer);

        let first = tabContainer.addTab({id: "ctx-a", title: "One"});
        let second = tabContainer.addTab({id: "ctx-b", title: "Two", select: false});
        tabContainer.setSelectionRequestHandler((tabId) => {
            requested.push(tabId);
            return true;
        });
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        tabContainer.getHtml()
            .get()
            .querySelector("[data-ym-context-id=\"" + second.tabId + "\"]")
            .dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(requested).toEqual(["ctx-b"]);
        expect(tabContainer.getSelectedTabId()).toBe(first.tabId);
    });

    it("renders close triggers from the container close policy", () => {
        let tabContainer = new TabContainer();
        let closeRequests = [];
        let selectionRequests = [];

        appendRoot(tabContainer);

        let tab = tabContainer.addTab({id: "ctx-a", title: "One"});
        tabContainer.setCloseRequestHandler((tabId) => {
            closeRequests.push(tabId);
            return true;
        });
        tabContainer.setSelectionRequestHandler((tabId) => {
            selectionRequests.push(tabId);
            return true;
        });
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = tabContainer.getHtml().get();
        let closeTrigger = findTabElement(root, tab.tabId)
            .querySelector("[data-ym-role=\"tab-close-trigger\"]");

        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("visible");

        tabContainer.setCloseMode("locked");
        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("hidden");
        expect(closeTrigger.style.pointerEvents).toBe("none");

        closeTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(closeRequests).toEqual([]);
        expect(selectionRequests).toEqual([]);

        tabContainer.setCloseMode("closable");
        expect(closeTrigger.style.display).toBe("flex");
        expect(closeTrigger.style.visibility).toBe("visible");
        expect(closeTrigger.style.pointerEvents).toBe("");

        closeTrigger.dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(closeRequests).toEqual(["ctx-a"]);
        expect(selectionRequests).toEqual([]);
    });

    it("keeps DOM ids unique when different tab containers use the same context id", () => {
        let firstContainer = new TabContainer();
        let secondContainer = new TabContainer();

        appendRoot(firstContainer);
        appendRoot(secondContainer);

        firstContainer.addTab({id: "notes", title: "Notes"});
        secondContainer.addTab({id: "notes", title: "Notes"});
        firstContainer.transform(firstContainer);
        secondContainer.transform(secondContainer);

        let firstRoot = firstContainer.getHtml().get();
        let secondRoot = secondContainer.getHtml().get();
        let firstTab = findTabElement(firstRoot, "notes");
        let secondTab = findTabElement(secondRoot, "notes");

        expect(firstTab).toBeInstanceOf(Element);
        expect(secondTab).toBeInstanceOf(Element);
        expect(firstTab.id).not.toBe("notes");
        expect(secondTab.id).not.toBe("notes");
        expect(firstTab.id).not.toBe(secondTab.id);
        expect(firstTab.getAttribute("data-ym-context-id")).toBe("notes");
        expect(secondTab.getAttribute("data-ym-context-id")).toBe("notes");
    });

    it("opens a tab context menu and routes close commands through the container request API", () => {
        let tabContainer = new TabContainer();
        let closeRequests = [];

        appendRoot(tabContainer);

        tabContainer.addTab({id: "ctx-a", title: "Alpha", select: false});
        tabContainer.addTab({id: "ctx-b", title: "Beta", dirty: true});
        tabContainer.addTab({id: "ctx-c", title: "Charlie", closable: false, select: false});
        tabContainer.addTab({
            id: "ctx-d",
            title: "Delta",
            contextData: {
                readOnly: true
            },
            select: false
        });
        tabContainer.setCloseRequestHandler((tabId) => {
            closeRequests.push(tabId);
            return tabContainer.removeTabById(tabId) != null;
        });
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = tabContainer.getHtml().get();
        let event = new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        });
        findTabElement(root, "ctx-b").dispatchEvent(event);

        let popupRoot = document.querySelector("[data-ym-tab-context-menu=\"true\"]");
        expect(event.defaultPrevented).toBe(true);
        expect(popupRoot).not.toBe(null);
        expect(Array.from(
            popupRoot.querySelectorAll("[data-ym-role=\"menu-item-title\"]")
        ).map((node) => node.textContent)).toEqual([
            "Переместить в группу слева",
            "Переместить в группу справа",
            "Разделить",
            "Разделить справа",
            "Разделить снизу",
            "Переместить в новую группу слева",
            "Переместить в новую группу справа",
            "Переместить в новую группу сверху",
            "Переместить в новую группу снизу",
            "Закрыть",
            "Закрыть группу",
            "Закрыть все вкладки, кроме активной",
            "Закрыть все вкладки",
            "Закрыть все неизмененные вкладки",
            "Закрыть вкладки слева",
            "Закрыть вкладки справа",
            "Закрыть все редакторы только для чтения"
        ]);

        expect(findContextMenuItem("move-to-left-group").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("move-to-right-group").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-left").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-view-right").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-view-down").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-right").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-up").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-down").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("close-group").getAttribute("data-ym-state-disabled")).toBe(null);
        expect(findContextMenuItem("close-left").getAttribute("data-ym-state-disabled")).toBe(null);
        expect(findContextMenuItem("close-readonly").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("close-left").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(closeRequests).toEqual(["ctx-a"]);
        expect(tabContainer.hasTab("ctx-a")).toBe(false);
        expect(document.querySelector("[data-ym-tab-context-menu=\"true\"]")).toBe(null);

        tabContainer.removeFromDocument();
    });

    it("moves a tab into a new split pane group from the tab context menu", () => {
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

        workspace.openContext({contextId: "ctx-a", title: "Alpha"});
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("split").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("split-right").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("split-right").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "preview"]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b"]);

        let newGroup = splitPane.getPaneComponents("workspace-split")[0];
        expect(newGroup).toBeInstanceOf(TabbedPane);
        expect(newGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a"]);
        expect(document.querySelector("[data-ym-tab-context-menu=\"true\"]")).toBe(null);

        splitPane.removeFromDocument();
    });

    it("preserves dom-bound editor host nodes when moving a tab into a new split pane group", () => {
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
        let editorShell = new EditorShell();
        let externalHost = new ExternalPluginHost();

        editorShell.addTo("editor", externalHost);
        workspace.openContext({
            contextId: "ctx-editor",
            title: "Editor",
            content: editorShell
        });
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let editorShellElement = editorShell.getHtml().get();
        let externalHostElement = externalHost.getHtml().get();
        let editorShellLifecycle = {
            insert: vi.fn(),
            remove: vi.fn()
        };
        let externalHostLifecycle = {
            insert: vi.fn(),
            remove: vi.fn()
        };
        editorShell.addDocumentChangedListener(editorShellLifecycle);
        externalHost.addDocumentChangedListener(externalHostLifecycle);
        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-editor").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("split-right").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("split-right").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        let newGroup = splitPane.getPaneComponents("workspace-split")[0];
        expect(newGroup).toBeInstanceOf(TabbedPane);
        expect(workspace.getContextComponent("ctx-editor")).toBe(null);
        expect(newGroup.getContextComponent("ctx-editor")).toBe(editorShell);
        expect(editorShell.getHtml().get()).toBe(editorShellElement);
        expect(externalHost.getHtml().get()).toBe(externalHostElement);
        expect(editorShellElement.contains(externalHostElement)).toBe(true);
        expect(editorShellElement.isConnected).toBe(true);
        expect(externalHostElement.isConnected).toBe(true);
        expect(editorShellLifecycle.remove).not.toHaveBeenCalled();
        expect(editorShellLifecycle.insert).not.toHaveBeenCalled();
        expect(externalHostLifecycle.remove).not.toHaveBeenCalled();
        expect(externalHostLifecycle.insert).not.toHaveBeenCalled();

        splitPane.removeFromDocument();
    });

    it("preserves dom-bound editor host nodes when moving a tab into an adjacent split pane group", () => {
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
        let editorShell = new EditorShell();
        let externalHost = new ExternalPluginHost();

        editorShell.addTo("editor", externalHost);
        workspace.openContext({
            contextId: "ctx-editor",
            title: "Editor",
            content: editorShell
        });
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let editorShellElement = editorShell.getHtml().get();
        let externalHostElement = externalHost.getHtml().get();
        let editorShellLifecycle = {
            insert: vi.fn(),
            remove: vi.fn()
        };
        let externalHostLifecycle = {
            insert: vi.fn(),
            remove: vi.fn()
        };
        editorShell.addDocumentChangedListener(editorShellLifecycle);
        externalHost.addDocumentChangedListener(externalHostLifecycle);
        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-editor").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("move-to-right-group").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("move-to-right-group").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(workspace.getContextComponent("ctx-editor")).toBe(null);
        expect(preview.getContextComponent("ctx-editor")).toBe(editorShell);
        expect(editorShell.getHtml().get()).toBe(editorShellElement);
        expect(externalHost.getHtml().get()).toBe(externalHostElement);
        expect(editorShellElement.contains(externalHostElement)).toBe(true);
        expect(editorShellElement.isConnected).toBe(true);
        expect(externalHostElement.isConnected).toBe(true);
        expect(editorShellLifecycle.remove).not.toHaveBeenCalled();
        expect(editorShellLifecycle.insert).not.toHaveBeenCalled();
        expect(externalHostLifecycle.remove).not.toHaveBeenCalled();
        expect(externalHostLifecycle.insert).not.toHaveBeenCalled();

        splitPane.removeFromDocument();
    });

    it("splits a tab into a duplicate view without moving the source context", () => {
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
        let sourceContent = new TabbedPane();
        let splitContent = new TabbedPane();
        sourceContent.createSplitView = vi.fn(() => splitContent);

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            content: sourceContent
        });
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("split").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("split").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "preview"]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a", "ctx-b"]);

        let newGroup = splitPane.getPaneComponents("workspace-split")[0];
        expect(newGroup).toBeInstanceOf(TabbedPane);
        expect(newGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a-split"]);
        expect(workspace.getContextComponent("ctx-a")).toBe(sourceContent);
        expect(newGroup.getContextComponent("ctx-a-split")).toBe(splitContent);
        expect(sourceContent.createSplitView).toHaveBeenCalledWith(expect.objectContaining({
            sourceContextId: "ctx-a",
            targetContextId: "ctx-a-split",
            sourceTabbedPane: workspace,
            targetTabbedPane: newGroup,
            splitPane: splitPane
        }));
        expect(document.querySelector("[data-ym-tab-context-menu=\"true\"]")).toBe(null);

        splitPane.removeFromDocument();
    });

    it("splits a tab view downward by nesting a vertical split pane", () => {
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
        let sourceContent = new TabbedPane();
        let splitContent = new TabbedPane();
        sourceContent.createSplitView = vi.fn(() => splitContent);

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            content: sourceContent
        });
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("split-view-down").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("split-view-down").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        let nestedSplitPane = splitPane.getPaneComponents("workspace")[0];
        expect(nestedSplitPane).toBeInstanceOf(SplitPane);
        expect(nestedSplitPane.getOrientation()).toBe("vertical");
        expect(nestedSplitPane.getPaneIds()).toEqual(["workspace", "workspace-split"]);
        expect(nestedSplitPane.getPaneComponents("workspace")[0]).toBe(workspace);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a", "ctx-b"]);

        let newGroup = nestedSplitPane.getPaneComponents("workspace-split")[0];
        expect(newGroup).toBeInstanceOf(TabbedPane);
        expect(newGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a-split"]);
        expect(workspace.getContextComponent("ctx-a")).toBe(sourceContent);
        expect(newGroup.getContextComponent("ctx-a-split")).toBe(splitContent);
        expect(sourceContent.createSplitView).toHaveBeenCalledTimes(1);
        let splitViewInput = sourceContent.createSplitView.mock.calls[0][0];
        expect(splitViewInput.sourceContextId).toBe("ctx-a");
        expect(splitViewInput.targetContextId).toBe("ctx-a-split");
        expect(splitViewInput.sourceTabbedPane).toBe(workspace);
        expect(splitViewInput.targetTabbedPane).toBe(newGroup);
        expect(splitViewInput.splitPane).toBe(nestedSplitPane);
        expect(splitViewInput.options).toMatchObject({
            orientation: "vertical",
            position: "after"
        });
        expect(document.querySelector("[data-ym-tab-context-menu=\"true\"]")).toBe(null);

        splitPane.removeFromDocument();
    });

    it("keeps the legacy split command horizontal inside a vertical tab group split", () => {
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
        let firstContent = new TabbedPane();
        let firstSplitContent = new TabbedPane();
        let secondContent = new TabbedPane();
        let secondSplitContent = new TabbedPane();
        firstContent.createSplitView = vi.fn(() => firstSplitContent);
        secondContent.createSplitView = vi.fn(() => secondSplitContent);

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            content: firstContent
        });
        workspace.openContext({
            contextId: "ctx-b",
            title: "Beta",
            content: secondContent,
            select: false
        });
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));
        findContextMenuItem("split-view-down").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        let verticalSplitPane = splitPane.getPaneComponents("workspace")[0];
        expect(verticalSplitPane).toBeInstanceOf(SplitPane);
        expect(verticalSplitPane.getOrientation()).toBe("vertical");
        expect(verticalSplitPane.getPaneComponents("workspace")[0]).toBe(workspace);

        findTabElement(root, "ctx-b").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));
        expect(findContextMenuItem("split").getAttribute("data-ym-state-disabled")).toBe(null);
        findContextMenuItem("split").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        let horizontalSplitPane = verticalSplitPane.getPaneComponents("workspace")[0];
        expect(horizontalSplitPane).toBeInstanceOf(SplitPane);
        expect(horizontalSplitPane.getOrientation()).toBe("horizontal");
        expect(horizontalSplitPane.getPaneComponents("workspace")[0]).toBe(workspace);
        let newGroup = horizontalSplitPane.getPaneComponents("workspace-split")[0];
        expect(newGroup).toBeInstanceOf(TabbedPane);
        expect(newGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b-split"]);
        expect(newGroup.getContextComponent("ctx-b-split")).toBe(secondSplitContent);

        expect(secondContent.createSplitView).toHaveBeenCalledTimes(1);
        let splitViewInput = secondContent.createSplitView.mock.calls[0][0];
        expect(splitViewInput.splitPane).toBe(horizontalSplitPane);
        expect(splitViewInput.options).toMatchObject({
            orientation: "horizontal",
            position: "after"
        });

        splitPane.removeFromDocument();
    });

    it("keeps split context ids unique across sibling tab groups", () => {
        let frame = new Frame();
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
        let detachedGroup = new TabbedPane();
        let sourceContent = new TabbedPane();
        let firstSplitContent = new TabbedPane();
        let secondSplitContent = new TabbedPane();
        sourceContent.createSplitView = vi.fn()
            .mockReturnValueOnce(firstSplitContent)
            .mockReturnValueOnce(secondSplitContent);

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            content: sourceContent
        });
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        detachedGroup.openContext({contextId: "ctx-a-split", title: "Existing Split"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        frame.addTo("center", splitPane);
        frame.addTo("side", detachedGroup);
        appendRoot(frame);
        frame.transform(frame);
        frame.insertToDocument();

        expect(workspace.requestSplitContextView("ctx-a", {position: "after"})).toBe(true);
        expect(workspace.requestSplitContextView("ctx-a", {position: "after"})).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split-1", "workspace-split", "preview"]);
        let firstGroup = splitPane.getPaneComponents("workspace-split")[0];
        let secondGroup = splitPane.getPaneComponents("workspace-split-1")[0];
        expect(firstGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a-split-1"]);
        expect(secondGroup.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a-split-2"]);
        expect(firstGroup.getContextComponent("ctx-a-split-1")).toBe(firstSplitContent);
        expect(secondGroup.getContextComponent("ctx-a-split-2")).toBe(secondSplitContent);
        expect(sourceContent.createSplitView.mock.calls[1][0]).toMatchObject({
            sourceContextId: "ctx-a",
            targetContextId: "ctx-a-split-2"
        });

        frame.removeFromDocument();
    });

    it("moves a tab into an existing adjacent split pane group from the tab context menu", () => {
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

        workspace.openContext({contextId: "ctx-a", title: "Alpha"});
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("move-to-left-group").getAttribute("data-ym-state-disabled")).toBe("true");
        expect(findContextMenuItem("move-to-right-group").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("move-to-right-group").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-preview", "ctx-a"]);
        expect(document.querySelector("[data-ym-tab-context-menu=\"true\"]")).toBe(null);

        splitPane.removeFromDocument();
    });

    it("closes the current split pane tab group from the tab context menu", () => {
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

        workspace.openContext({contextId: "ctx-a", title: "Alpha"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        appendRoot(splitPane);
        splitPane.transform(splitPane);
        splitPane.insertToDocument();

        let root = splitPane.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        expect(findContextMenuItem("close-group").getAttribute("data-ym-state-disabled")).toBe(null);

        findContextMenuItem("close-group").dispatchEvent(new MouseEvent("click", {bubbles: true}));

        expect(workspace.getParent()).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["preview"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-preview"]);
        expect(document.querySelector("[data-ym-tab-context-menu=\"true\"]")).toBe(null);

        splitPane.removeFromDocument();
    });

    it("disables tab context menu close commands when the container close mode is locked", () => {
        let tabContainer = new TabContainer();
        let closeRequests = [];

        appendRoot(tabContainer);

        tabContainer.addTab({id: "ctx-a", title: "Alpha"});
        tabContainer.addTab({id: "ctx-b", title: "Beta", select: false});
        tabContainer.setCloseRequestHandler((tabId) => {
            closeRequests.push(tabId);
            return true;
        });
        tabContainer.setCloseMode("locked");
        tabContainer.transform(tabContainer);
        tabContainer.insertToDocument();

        let root = tabContainer.getHtml().get();
        findTabElement(root, "ctx-a").dispatchEvent(new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: 24,
            clientY: 18
        }));

        let popupRoot = document.querySelector("[data-ym-tab-context-menu=\"true\"]");
        expect(popupRoot).not.toBe(null);
        expect(Array.from(
            popupRoot.querySelectorAll("[data-ym-tab-context-menu-item=\"true\"]")
        ).every((element) => element.getAttribute("data-ym-state-disabled") === "true")).toBe(true);

        findContextMenuItem("close").dispatchEvent(new MouseEvent("click", {bubbles: true}));
        expect(closeRequests).toEqual([]);

        tabContainer.removeFromDocument();
    });

});
