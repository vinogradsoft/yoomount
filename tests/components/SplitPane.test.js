// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import SplitPane from "../../src/components/SplitPane.js";
import TabbedPane from "../../src/components/TabbedPane.js";
import TopBar from "../../src/components/TopBar.js";
import {
    TABBED_PANE_CLOSE_TAB,
    TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS
} from "../../src/components/TabbedPaneIntentNames.js";
import {
    SPLIT_PANE_INSERT_PANE,
    SPLIT_PANE_REMOVE_PANE,
    SPLIT_PANE_RESIZE,
    SPLIT_PANE_SET_PANE_VISIBILITY,
    SPLIT_PANE_SET_ORIENTATION
} from "../../src/components/SplitPaneIntentNames.js";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";

function createEnvironment(config) {
    let currentDefinition = config;
    let factory = new ComponentFactory();

    return {
        getDefinition() {
            return currentDefinition;
        },
        setDefinition(definition) {
            currentDefinition = definition;
        },
        withDefinition(definition, callback) {
            let previousDefinition = currentDefinition;
            currentDefinition = definition;
            try {
                return callback();
            } finally {
                currentDefinition = previousDefinition;
            }
        },
        createComponent(name) {
            return factory.create(name);
        },
        notifyComponentCreated() {
        }
    };
}

function getSplitPanePane(root, paneId) {
    return Array.from(root.children).find((element) => {
        return element.getAttribute("data-ym-role") === "split-pane-pane"
            && element.getAttribute("data-ym-pane-id") === paneId;
    }) || null;
}

function getSplitPanePaneIds(root) {
    return Array.from(root.children)
        .filter((pane) => pane.getAttribute("data-ym-role") === "split-pane-pane")
        .map((pane) => pane.getAttribute("data-ym-pane-id"));
}

describe("SplitPane", () => {

    it("owns start and end panes through root component roles", () => {
        let splitPane = new SplitPane();
        let start = new TabbedPane();
        let end = new TabbedPane();

        splitPane.addTo("start", start);
        splitPane.addTo("end", end);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        expect(splitPane.getStartComponents()).toEqual([start]);
        expect(splitPane.getEndComponents()).toEqual([end]);
        expect(root.querySelectorAll('[data-ym-role="split-pane-pane"]')).toHaveLength(2);
        expect(root.querySelectorAll('[data-ym-role="split-pane-divider"]')).toHaveLength(1);
        expect(getSplitPanePane(root, "start").contains(start.getHtml().get())).toBe(true);
        expect(getSplitPanePane(root, "end").contains(end.getHtml().get())).toBe(true);
    });

    it("owns arbitrary pane ids without nested binary split panes", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                sizePx: 520,
                minSizePx: 320
            }, {
                id: "preview",
                minSizePx: 240
            }, {
                id: "inspector",
                minSizePx: 180
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let inspector = new TabbedPane();

        splitPane.addTo("pane:workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.addTo("inspector", inspector);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        expect(root.querySelectorAll('[data-ym-role="split-pane-pane"]')).toHaveLength(3);
        expect(root.querySelectorAll('[data-ym-role="split-pane-divider"]')).toHaveLength(2);
        expect(getSplitPanePane(root, "workspace").contains(workspace.getHtml().get())).toBe(true);
        expect(getSplitPanePane(root, "preview").contains(preview.getHtml().get())).toBe(true);
        expect(getSplitPanePane(root, "inspector").contains(inspector.getHtml().get())).toBe(true);
        expect(splitPane.getPaneComponents("workspace")).toEqual([workspace]);
        expect(splitPane.getPaneComponents("preview")).toEqual([preview]);
        expect(splitPane.getPaneComponents("inspector")).toEqual([inspector]);
    });

    it("keeps configured nested split panes mounted in arbitrary pane roles", () => {
        let splitPane = new SplitPane();
        splitPane.buildFromEnvironment(createEnvironment({
            state: {
                panes: [{
                    id: "left-reveal",
                    sizePx: 0,
                    minSizePx: 0
                }, {
                    id: "workspace",
                    minSizePx: 320
                }, {
                    id: "right-reveal",
                    sizePx: 240,
                    minSizePx: 0
                }]
            },
            children: [{
                component: "SplitPane",
                role: "pane:workspace",
                state: {
                    panes: [{
                        id: "start"
                    }, {
                        id: "end"
                    }]
                },
                children: [{
                    component: "TabbedPane",
                    role: "pane:start"
                }, {
                    component: "TabbedPane",
                    role: "pane:end"
                }]
            }]
        }));

        let nested = splitPane.getChildrenInRole("workspace")[0];
        let nestedStart = nested.getStartComponents()[0];
        let nestedEnd = nested.getEndComponents()[0];
        let root = splitPane.getHtml().get();

        document.body.appendChild(root);
        splitPane.insertToDocument();
        splitPane.transform(splitPane);

        let rootElement = document.getElementById(splitPane.getId());
        let nestedElement = document.getElementById(nested.getId());
        let nestedStartElement = document.getElementById(nestedStart.getId());
        let nestedEndElement = document.getElementById(nestedEnd.getId());

        expect(rootElement).toBeInstanceOf(Element);
        expect(nestedElement).toBeInstanceOf(Element);
        expect(nestedStartElement).toBeInstanceOf(Element);
        expect(nestedEndElement).toBeInstanceOf(Element);
        expect(getSplitPanePane(rootElement, "workspace").contains(nestedElement)).toBe(true);
        expect(getSplitPanePane(nestedElement, "start").contains(nestedStartElement)).toBe(true);
        expect(getSplitPanePane(nestedElement, "end").contains(nestedEndElement)).toBe(true);
        expect(Array.from(rootElement.children)
            .filter((element) => element.getAttribute("data-ym-role") === "split-pane-divider"))
            .toHaveLength(2);
        expect(Array.from(nestedElement.children)
            .filter((element) => element.getAttribute("data-ym-role") === "split-pane-divider"))
            .toHaveLength(1);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("renders duplicate pane ids only into the direct split pane child", () => {
        let outer = new SplitPane();
        let nested = new SplitPane();
        let nestedEnd = new TabbedPane();
        let outerEnd = new TabbedPane();

        nestedEnd.openContext({contextId: "nested", title: "Nested"});
        outerEnd.openContext({contextId: "outer", title: "Outer"});
        outer.addTo("start", nested);
        nested.addTo("end", nestedEnd);
        outer.addTo("end", outerEnd);
        outer.transform(outer);

        let outerRoot = outer.getHtml().get();
        let nestedRoot = nested.getHtml().get();
        let outerEndElement = outerEnd.getHtml().get();

        expect(outer.getRoleTarget("end")).toBe(getSplitPanePane(outerRoot, "end"));
        expect(getSplitPanePane(outerRoot, "end").contains(outerEndElement)).toBe(true);
        expect(getSplitPanePane(nestedRoot, "end").contains(outerEndElement)).toBe(false);
        expect(getSplitPanePane(nestedRoot, "end").contains(nestedEnd.getHtml().get())).toBe(true);
    });

    it("updates DOM pane structure for dynamic topology changes without losing pane children", () => {
        let splitPane = new SplitPane();
        let start = new TabbedPane();
        let end = new TabbedPane();

        splitPane.addTo("start", start);
        splitPane.addTo("end", end);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        expect(getSplitPanePaneIds(root)).toEqual(["start", "end"]);
        expect(root.querySelectorAll('[data-ym-role="split-pane-divider"]')).toHaveLength(1);

        expect(splitPane.requestInsertPane("preview", 1, {
            sizePx: 240,
            minSizePx: 120,
            maxSizePx: 640
        })).toBe(true);

        let previewPane = getSplitPanePane(root, "preview");
        expect(getSplitPanePaneIds(root)).toEqual(["start", "preview", "end"]);
        expect(Array.from(root.querySelectorAll('[data-ym-role="split-pane-divider"]'))
            .map((divider) => divider.getAttribute("data-ym-divider-index"))).toEqual(["0", "1"]);
        expect(previewPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("240px");
        expect(previewPane.style.getPropertyValue("--studio-split-pane-pane-min-size")).toBe("120px");
        expect(previewPane.style.getPropertyValue("--studio-split-pane-pane-max-size")).toBe("640px");
        expect(getSplitPanePane(root, "start").contains(start.getHtml().get())).toBe(true);
        expect(getSplitPanePane(root, "end").contains(end.getHtml().get())).toBe(true);

        expect(splitPane.requestRemovePane("preview")).toBe(true);

        expect(getSplitPanePaneIds(root)).toEqual(["start", "end"]);
        expect(getSplitPanePane(root, "preview")).toBe(null);
        expect(Array.from(root.querySelectorAll('[data-ym-role="split-pane-divider"]'))
            .map((divider) => divider.getAttribute("data-ym-divider-index"))).toEqual(["0"]);
        expect(getSplitPanePane(root, "start").contains(start.getHtml().get())).toBe(true);
        expect(getSplitPanePane(root, "end").contains(end.getHtml().get())).toBe(true);
    });

    it("removes an empty tabbed pane group after its last context closes", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }, {
                id: "inspector",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let inspector = new TabbedPane();

        workspace.openContext({contextId: "ctx-workspace", title: "Workspace"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        inspector.openContext({contextId: "ctx-inspector", title: "Inspector"});

        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.addTo("inspector", inspector);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        expect(getSplitPanePaneIds(root)).toEqual(["workspace", "preview", "inspector"]);

        expect(preview.closeContext("ctx-preview")).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "inspector"]);
        expect(preview.getParent()).toBe(null);
        expect(getSplitPanePane(root, "preview")).toBe(null);
        expect(getSplitPanePane(root, "workspace").contains(workspace.getHtml().get())).toBe(true);
        expect(getSplitPanePane(root, "inspector").contains(inspector.getHtml().get())).toBe(true);
    });

    it("removes an emptied tab group pane after reparenting the tabbed pane", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace"
            }, {
                id: "workspace-split"
            }]
        });
        let workspace = new TabbedPane();
        let splitGroup = new TabbedPane();

        workspace.openContext({contextId: "ctx-workspace", title: "Workspace"});
        splitGroup.openContext({contextId: "ctx-split", title: "Split"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("workspace-split", splitGroup);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split"]);
        expect(splitPane.getPaneComponents("workspace-split")).toEqual([splitGroup]);

        splitPane.addTo("workspace", splitGroup);

        expect(splitPane.getPaneIds()).toEqual(["workspace"]);
        expect(splitPane.getPaneComponents("workspace")).toEqual([workspace, splitGroup]);
        expect(splitPane.getPaneComponents("workspace-split")).toEqual([]);
        expect(splitGroup.getParent()).toBe(splitPane);
        expect(splitGroup.getRole()).toBe("pane:workspace");
    });

    it("does not remove a pane when adding its tabbed pane to the same pane again", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace"
            }, {
                id: "workspace-split"
            }]
        });
        let splitGroup = new TabbedPane();

        splitGroup.openContext({contextId: "ctx-split", title: "Split"});
        splitPane.addTo("workspace-split", splitGroup);

        expect(splitPane.addTo("workspace-split", splitGroup)).toBe(splitGroup);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split"]);
        expect(splitPane.getPaneComponents("workspace-split")).toEqual([splitGroup]);
        expect(splitGroup.getParent()).toBe(splitPane);
        expect(splitGroup.getRole()).toBe("pane:workspace-split");
    });

    it("removes an empty tabbed pane group locally when runtime close command is accepted", () => {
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
        let sent = [];

        workspace.setRuntimeContract({
            pluginId: "WorkspaceTabs",
            instanceId: "workspaceTabs",
            room: "workspace.host",
            transport: {
                accept: TABBED_PANE_INTENT_MESSAGE_DESCRIPTORS
            }
        });
        workspace.setSender({
            sendMessage(message) {
                sent.push(message);
                if (message.body.name === TABBED_PANE_CLOSE_TAB) {
                    workspace.closeContext(message.body.meta.contextId);
                }
                return true;
            }
        });

        workspace.openContext({contextId: "ctx-workspace", title: "Workspace"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        expect(workspace.requestCloseContext("ctx-workspace")).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["preview"]);
        expect(workspace.getParent()).toBe(null);
        expect(sent.map((message) => message.body.name)).toEqual([TABBED_PANE_CLOSE_TAB]);
    });

    it("keeps the last empty tabbed pane group instead of removing the final pane", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();

        workspace.openContext({contextId: "ctx-workspace", title: "Workspace"});
        splitPane.addTo("workspace", workspace);
        splitPane.transform(splitPane);

        expect(workspace.closeContext("ctx-workspace")).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace"]);
        expect(workspace.getParent()).toBe(splitPane);
        expect(workspace.getContextDescriptors()).toHaveLength(0);
    });

    it("keeps a configured tab group split mounted when its last sibling pane is removed", () => {
        let outerSplit = new SplitPane({
            panes: [{
                id: "workspace"
            }, {
                id: "inspector"
            }]
        });
        let workspaceSplit = new SplitPane({
            collapseSinglePane: false,
            panes: [{
                id: "start"
            }, {
                id: "end"
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();

        workspace.openContext({contextId: "ctx-workspace", title: "Workspace"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        outerSplit.addTo("workspace", workspaceSplit);
        workspaceSplit.addTo("start", workspace);
        workspaceSplit.addTo("end", preview);

        expect(preview.closeContext("ctx-preview")).toBe(true);

        expect(outerSplit.getPaneIds()).toEqual(["workspace", "inspector"]);
        expect(outerSplit.getPaneComponents("workspace")).toEqual([workspaceSplit]);
        expect(workspaceSplit.getPaneIds()).toEqual(["start"]);
        expect(workspaceSplit.getPaneComponents("start")).toEqual([workspace]);
        expect(workspace.getParent()).toBe(workspaceSplit);
    });

    it("does not remove a pane when the empty tabbed pane shares it with another component", () => {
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
        let extra = new TabbedPane();

        workspace.openContext({contextId: "ctx-workspace", title: "Workspace"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        extra.openContext({contextId: "ctx-extra", title: "Extra"});

        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.addTo("preview", extra);
        splitPane.transform(splitPane);

        expect(preview.closeContext("ctx-preview")).toBe(true);

        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
        expect(preview.getParent()).toBe(splitPane);
        expect(extra.getParent()).toBe(splitPane);
    });

    it("moves a tabbed pane context into a new adjacent tab group", () => {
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
        let hosted = new TopBar();
        let hostedContexts = [];
        hosted.setActiveContext = vi.fn((context) => {
            hostedContexts.push(context);
        });

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            dirty: true,
            tooltip: "Alpha tab",
            contextData: {
                resourceUri: "dev://alpha.md"
            },
            content: hosted
        });
        workspace.openContext({
            contextId: "ctx-b",
            title: "Beta",
            select: false
        });
        preview.openContext({
            contextId: "ctx-preview",
            title: "Preview"
        });

        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.transform(splitPane);

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            paneId: "alpha",
            position: "after",
            pane: {
                minSizePx: 120,
                sizePx: 240
            }
        });

        expect(moved).toMatchObject({
            contextId: "ctx-a",
            paneId: "alpha"
        });
        expect(moved.group).toBeInstanceOf(TabbedPane);
        expect(splitPane.getPaneIds()).toEqual(["workspace", "alpha", "preview"]);
        expect(splitPane.getPaneDescriptor("alpha")).toMatchObject({
            id: "alpha",
            minSizePx: 120,
            sizePx: 240
        });
        expect(splitPane.getPaneSizePx("workspace")).toBe(null);
        expect(splitPane.getPaneComponents("alpha")).toEqual([moved.group]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b"]);
        expect(moved.group.getContextDescriptors({effectiveClosable: false})).toMatchObject([{
            contextId: "ctx-a",
            label: "Alpha",
            dirty: true,
            tooltip: "Alpha tab",
            contextData: {
                resourceUri: "dev://alpha.md"
            }
        }]);
        expect(workspace.getContextComponent("ctx-a")).toBe(null);
        expect(moved.group.getContextComponent("ctx-a")).toBe(hosted);
        expect(hosted.getParent()).toBe(moved.group);
        expect(preview.getParent()).toBe(splitPane);
        let ctxAContexts = hostedContexts.filter((context) => context != null && context.tabId === "ctx-a");
        expect(ctxAContexts.length).toBeGreaterThan(0);
        expect(ctxAContexts.every((context) => context.descriptor != null &&
            context.contextData.resourceUri === "dev://alpha.md")).toBe(true);
    });

    it("splits a visible tab group pane evenly when no explicit pane size is requested", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 80
            }, {
                id: "preview",
                minSizePx: 80
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-a", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-b", title: "Beta"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});

        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.transform(splitPane);

        let workspacePane = getSplitPanePane(splitPane.getHtml().get(), "workspace");
        workspacePane.getBoundingClientRect = () => ({
            left: 0,
            right: 806,
            top: 0,
            bottom: 300,
            width: 806,
            height: 300
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            position: "after"
        });

        expect(moved).toMatchObject({
            contextId: "ctx-a",
            paneId: "workspace-split"
        });
        expect(splitPane.getPaneSizePx("workspace")).toBe(400);
        expect(splitPane.getPaneSizePx("workspace-split")).toBe(400);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b"]);
        expect(moved.group.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a"]);
    });

    it("recreates a closed split tab group pane without stale pane ownership", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 80
            }, {
                id: "preview",
                minSizePx: 80
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();

        workspace.openContext({contextId: "ctx-a", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        workspace.openContext({contextId: "ctx-c", title: "Gamma"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});

        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        let moveToSplitGroup = (contextId) => {
            let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, contextId, {
                paneId: "workspace-split",
                position: "after"
            });

            expect(moved).toMatchObject({
                contextId: contextId,
                paneId: "workspace-split"
            });
            expect(moved.group).toBeInstanceOf(TabbedPane);
            expect(moved.group).not.toBe(workspace);
            expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split", "preview"]);
            expect(getSplitPanePaneIds(root)).toEqual(["workspace", "workspace-split", "preview"]);
            expect(splitPane.getPaneComponents("workspace-split")).toEqual([moved.group]);
            expect(getSplitPanePane(root, "workspace-split").contains(moved.group.getHtml().get())).toBe(true);
            expect(moved.group.getParent()).toBe(splitPane);
            expect(moved.group.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual([contextId]);
            return moved.group;
        };
        let expectSplitGroupClosed = (group) => {
            expect(group.getParent()).toBe(null);
            expect(splitPane.getPaneIds()).toEqual(["workspace", "preview"]);
            expect(getSplitPanePaneIds(root)).toEqual(["workspace", "preview"]);
            expect(splitPane.getPaneComponents("workspace-split")).toEqual([]);
            expect(getSplitPanePane(root, "workspace-split")).toBe(null);
            expect(getSplitPanePane(root, "workspace").contains(workspace.getHtml().get())).toBe(true);
            expect(getSplitPanePane(root, "preview").contains(preview.getHtml().get())).toBe(true);
        };

        let firstGroup = moveToSplitGroup("ctx-a");
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b", "ctx-c"]);
        expect(firstGroup.closeContext("ctx-a", {force: true})).toBe(true);
        expectSplitGroupClosed(firstGroup);

        let secondGroup = moveToSplitGroup("ctx-b");
        expect(secondGroup).not.toBe(firstGroup);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-c"]);
        expect(secondGroup.closeContext("ctx-b", {force: true})).toBe(true);
        expectSplitGroupClosed(secondGroup);
    });

    it("uses the pre-insert visible pane size when splitting an existing tab group pane", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 80
            }, {
                id: "preview",
                minSizePx: 80
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        workspace.openContext({contextId: "ctx-a", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-b", title: "Beta"});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});

        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.removeComponent(preview);
        splitPane.removePane("preview");
        splitPane.transform(splitPane);

        let workspacePane = getSplitPanePane(splitPane.getHtml().get(), "workspace");
        workspacePane.getBoundingClientRect = () => {
            let width = splitPane.hasPane("workspace-split") ? 406 : 806;
            return {
                left: 0,
                right: width,
                top: 0,
                bottom: 300,
                width: width,
                height: 300
            };
        };

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            position: "after"
        });

        expect(moved).toMatchObject({
            contextId: "ctx-a",
            paneId: "workspace-split"
        });
        expect(splitPane.getPaneIds()).toEqual(["workspace", "workspace-split"]);
        expect(splitPane.getPaneSizePx("workspace")).toBe(400);
        expect(splitPane.getPaneSizePx("workspace-split")).toBe(400);
    });

    it("uses the direct source pane size when nested panes reuse the same id", () => {
        let splitPane = new SplitPane();
        let nested = new SplitPane();
        let nestedEnd = new TabbedPane();
        let workspace = new TabbedPane();

        nestedEnd.openContext({contextId: "ctx-nested", title: "Nested"});
        workspace.openContext({contextId: "ctx-a", title: "Alpha", select: false});
        workspace.openContext({contextId: "ctx-b", title: "Beta"});

        splitPane.addTo("start", nested);
        nested.addTo("end", nestedEnd);
        splitPane.addTo("end", workspace);
        splitPane.transform(splitPane);

        let root = splitPane.getHtml().get();
        let nestedRoot = nested.getHtml().get();
        getSplitPanePane(root, "end").getBoundingClientRect = () => ({
            left: 0,
            right: 806,
            top: 0,
            bottom: 300,
            width: 806,
            height: 300
        });
        getSplitPanePane(nestedRoot, "end").getBoundingClientRect = () => ({
            left: 0,
            right: 120,
            top: 0,
            bottom: 300,
            width: 120,
            height: 300
        });

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            position: "after"
        });

        expect(moved).toMatchObject({
            contextId: "ctx-a",
            paneId: "end-split"
        });
        expect(splitPane.getPaneSizePx("end")).toBe(400);
        expect(splitPane.getPaneSizePx("end-split")).toBe(400);
    });

    it("moves a tabbed pane context into a new group adjacent to another tab group", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }, {
                id: "inspector",
                minSizePx: 160
            }]
        });
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let inspector = new TabbedPane();
        let hosted = new SplitPane();

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            content: hosted
        });
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        inspector.openContext({contextId: "ctx-inspector", title: "Inspector"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);
        splitPane.addTo("inspector", inspector);

        expect(splitPane.canMoveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            anchorTabbedPane: preview,
            position: "after"
        })).toBe(true);

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            anchorTabbedPane: preview,
            paneId: "preview-split",
            position: "after"
        });

        expect(moved).toMatchObject({
            contextId: "ctx-a",
            paneId: "preview-split"
        });
        expect(moved.group).toBeInstanceOf(TabbedPane);
        expect(splitPane.getPaneIds()).toEqual(["workspace", "preview", "preview-split", "inspector"]);
        expect(splitPane.getPaneComponents("preview-split")).toEqual([moved.group]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-preview"]);
        expect(moved.group.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a"]);
        expect(moved.group.getContextComponent("ctx-a")).toBe(hosted);
        expect(hosted.getParent()).toBe(moved.group);
    });

    it("removes the source group when moving its last context into a new tab group", () => {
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

        let moved = splitPane.moveTabbedPaneContextToNewGroup(workspace, "ctx-a", {
            paneId: "alpha",
            position: "after"
        });

        expect(moved.group.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a"]);
        expect(workspace.getParent()).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["alpha", "preview"]);
        expect(splitPane.getPaneComponents("alpha")).toEqual([moved.group]);
    });

    it("moves a tabbed pane context into an adjacent existing tab group", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left",
                minSizePx: 120
            }, {
                id: "workspace",
                minSizePx: 160
            }, {
                id: "preview",
                minSizePx: 160
            }]
        });
        let left = new TabbedPane();
        let workspace = new TabbedPane();
        let preview = new TabbedPane();
        let hosted = new SplitPane();

        left.openContext({contextId: "ctx-left", title: "Left"});
        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            dirty: true,
            content: hosted
        });
        workspace.openContext({contextId: "ctx-b", title: "Beta", select: false});
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("left", left);
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        expect(splitPane.canMoveTabbedPaneContextToAdjacentGroup(workspace, "ctx-a", {
            position: "before"
        })).toBe(true);

        let moved = splitPane.moveTabbedPaneContextToAdjacentGroup(workspace, "ctx-a", {
            position: "before"
        });

        expect(moved).toMatchObject({
            contextId: "ctx-a",
            sourcePaneId: "workspace",
            paneId: "left"
        });
        expect(moved.group).toBe(left);
        expect(splitPane.getPaneIds()).toEqual(["left", "workspace", "preview"]);
        expect(left.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-left", "ctx-a"]);
        expect(workspace.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-b"]);
        expect(left.getContextDescriptorById("ctx-a", {effectiveClosable: false})).toMatchObject({
            contextId: "ctx-a",
            label: "Alpha",
            dirty: true
        });
        expect(workspace.getContextComponent("ctx-a")).toBe(null);
        expect(left.getContextComponent("ctx-a")).toBe(hosted);
        expect(hosted.getParent()).toBe(left);
        expect(preview.getParent()).toBe(splitPane);
    });

    it("removes the source group when moving its last context into an adjacent existing group", () => {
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

        let moved = splitPane.moveTabbedPaneContextToAdjacentGroup(workspace, "ctx-a", {
            position: "after"
        });

        expect(moved.group).toBe(preview);
        expect(workspace.getParent()).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["preview"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-preview", "ctx-a"]);
        expect(splitPane.getPaneComponents("preview")).toEqual([preview]);
    });

    it("preserves transfer content before removing an emptied source group", () => {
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
        hosted.shouldPreserveDomOnReparent = () => true;
        let removeSpy = vi.spyOn(hosted, "removeFromDocument");

        workspace.openContext({
            contextId: "ctx-a",
            title: "Alpha",
            content: hosted
        });
        preview.openContext({contextId: "ctx-preview", title: "Preview"});
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        let root = splitPane.getHtml().get();
        document.body.appendChild(root);
        splitPane.insertToDocument();

        expect(hosted.isDocumentInserted()).toBe(true);

        let moved = splitPane.moveTabbedPaneContextToAdjacentGroup(workspace, "ctx-a", {
            position: "after"
        });

        expect(moved.group).toBe(preview);
        expect(workspace.getParent()).toBe(null);
        expect(preview.getContextComponent("ctx-a")).toBe(hosted);
        expect(hosted.getParent()).toBe(preview);
        expect(hosted.isDocumentInserted()).toBe(true);
        expect(removeSpy).not.toHaveBeenCalled();

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("closes an incoming split sibling instead of adding duplicate resource views to one group", () => {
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
            contextId: "ctx-a",
            title: "Alpha",
            contextData: {
                resourceUri: "dev://shared.md"
            },
            content: sourceContent
        });
        preview.openContext({
            contextId: "ctx-a-split",
            title: "Alpha",
            contextData: {
                resourceUri: "dev://shared.md"
            },
            content: existingContent
        });
        splitPane.addTo("workspace", workspace);
        splitPane.addTo("preview", preview);

        expect(splitPane.canMoveTabbedPaneContextToAdjacentGroup(workspace, "ctx-a", {
            position: "after"
        })).toBe(true);

        let moved = splitPane.moveTabbedPaneContextToAdjacentGroup(workspace, "ctx-a", {
            position: "after"
        });

        expect(moved).toMatchObject({
            closed: true,
            contextId: "ctx-a",
            duplicateContextId: "ctx-a-split",
            sourcePaneId: "workspace",
            paneId: "preview"
        });
        expect(workspace.getParent()).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["preview"]);
        expect(preview.getContextDescriptors().map((descriptor) => descriptor.contextId)).toEqual(["ctx-a-split"]);
        expect(preview.getContextComponent("ctx-a-split")).toBe(existingContent);
        expect(sourceContent.getParent()).toBe(null);
    });

    it("does not create tab groups for tabbed panes outside the split pane", () => {
        let splitPane = new SplitPane();
        let foreign = new TabbedPane();

        foreign.openContext({contextId: "ctx-a", title: "Alpha"});

        expect(splitPane.createTabbedPaneGroupAdjacentTo(foreign, {
            paneId: "foreign"
        })).toBe(null);
        expect(splitPane.moveTabbedPaneContextToNewGroup(foreign, "ctx-a", {
            paneId: "foreign"
        })).toBe(null);
        expect(splitPane.moveTabbedPaneContextToAdjacentGroup(foreign, "ctx-a", {
            position: "after"
        })).toBe(null);
        expect(splitPane.getPaneIds()).toEqual(["start", "end"]);
    });

    it("roundtrips orientation, size constraints and nested panes through config", () => {
        let splitPane = new SplitPane();
        let nested = new SplitPane({
            orientation: "vertical",
            collapseSinglePane: false,
            primarySizePx: 180,
            minStartSizePx: 120,
            minEndSizePx: 140,
            maxStartSizePx: 620
        });

        splitPane.setOrientation("horizontal");
        splitPane.setMinStartSizePx(160);
        splitPane.setMinEndSizePx(220);
        splitPane.setMaxStartSizePx(900);
        splitPane.setPrimarySizePx(320.4);
        splitPane.addTo("start", nested);
        splitPane.addTo("end", new TabbedPane());

        let config = splitPane.toConfig();

        expect(config).toMatchObject({
            component: "SplitPane",
            state: {
                panes: [{
                    id: "start",
                    sizePx: 320,
                    minSizePx: 160,
                    maxSizePx: 900
                }, {
                    id: "end",
                    minSizePx: 220
                }]
            },
            children: [{
                component: "SplitPane",
                role: "pane:start",
                state: {
                    orientation: "vertical",
                    collapseSinglePane: false,
                    panes: [{
                        id: "start",
                        sizePx: 180,
                        minSizePx: 120,
                        maxSizePx: 620
                    }, {
                        id: "end",
                        minSizePx: 140
                    }]
                }
            }, {
                component: "TabbedPane",
                role: "pane:end"
            }]
        });

        let restored = new SplitPane();
        restored.buildFromEnvironment(createEnvironment(config));

        expect(restored.getOrientation()).toBe("horizontal");
        expect(restored.getPrimarySizePx()).toBe(320);
        expect(restored.getMinStartSizePx()).toBe(160);
        expect(restored.getMinEndSizePx()).toBe(220);
        expect(restored.getMaxStartSizePx()).toBe(900);
        expect(restored.getStartComponents()[0]).toBeInstanceOf(SplitPane);
        expect(restored.getStartComponents()[0].getOrientation()).toBe("vertical");
        expect(restored.getStartComponents()[0].shouldCollapseSinglePane()).toBe(false);
        expect(restored.getStartComponents()[0].getMinStartSizePx()).toBe(120);
        expect(restored.getStartComponents()[0].getMinEndSizePx()).toBe(140);
        expect(restored.getStartComponents()[0].getMaxStartSizePx()).toBe(620);
        expect(restored.getEndComponents()[0]).toBeInstanceOf(TabbedPane);
    });

    it("applies configured size bounds to the DOM contract", () => {
        let splitPane = new SplitPane({
            primarySizePx: 320,
            minStartSizePx: 140,
            minEndSizePx: 210,
            maxStartSizePx: 760
        });
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let endPane = getSplitPanePane(root, "end");

        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("320px");
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-min-size")).toBe("140px");
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-max-size")).toBe("760px");
        expect(endPane.style.getPropertyValue("--studio-split-pane-pane-min-size")).toBe("210px");
    });

    it("requests split pane resize and orientation through semantic commands when sender is available", () => {
        let splitPane = new SplitPane();
        let sent = [];

        splitPane.setRuntimeContract({
            pluginId: "WorkspaceSplit",
            instanceId: "workspaceSplit",
            room: "workspace.layout"
        });
        splitPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(splitPane.requestSetPrimarySizePx(412.6)).toBe(true);
        expect(splitPane.requestSetOrientation("vertical")).toBe(true);
        expect(splitPane.getPrimarySizePx()).toBe(null);
        expect(splitPane.getOrientation()).toBe("horizontal");
        expect(sent).toHaveLength(2);
        expect(sent[0]).toMatchObject({
            body: {
                name: SPLIT_PANE_RESIZE,
                family: "command",
                room: "workspace.layout",
                meta: {
                    target: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit"
                    },
                    dividerIndex: 0,
                    paneSizes: [{
                        paneId: "start",
                        sizePx: 413
                    }]
                }
            }
        });
        expect(sent[1]).toMatchObject({
            body: {
                name: SPLIT_PANE_SET_ORIENTATION,
                family: "command",
                room: "workspace.layout",
                meta: {
                    target: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit"
                    },
                    orientation: "vertical"
                }
            }
        });
    });

    it("requests pane topology changes through semantic commands when sender is available", () => {
        let splitPane = new SplitPane();
        let sent = [];

        splitPane.setRuntimeContract({
            pluginId: "WorkspaceSplit",
            instanceId: "workspaceSplit",
            room: "workspace.layout"
        });
        splitPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(splitPane.requestInsertPane("preview", 1, {
            sizePx: 300,
            minSizePx: 180,
            maxSizePx: 640
        })).toBe(true);
        expect(splitPane.hasPane("preview")).toBe(false);

        splitPane.insertPane("scratch", 1);
        expect(splitPane.requestRemovePane("scratch")).toBe(true);
        expect(splitPane.hasPane("scratch")).toBe(true);

        expect(sent).toHaveLength(2);
        expect(sent[0]).toMatchObject({
            body: {
                name: SPLIT_PANE_INSERT_PANE,
                family: "command",
                room: "workspace.layout",
                meta: {
                    target: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit"
                    },
                    index: 1,
                    pane: {
                        id: "preview",
                        sizePx: 300,
                        minSizePx: 180,
                        maxSizePx: 640
                    }
                }
            }
        });
        expect(sent[1]).toMatchObject({
            body: {
                name: SPLIT_PANE_REMOVE_PANE,
                family: "command",
                room: "workspace.layout",
                meta: {
                    target: {
                        pluginId: "WorkspaceSplit",
                        instanceId: "workspaceSplit"
                    },
                    paneId: "scratch"
                }
            }
        });
    });

    it("falls back locally for requested pane topology changes without sender", () => {
        let splitPane = new SplitPane();

        expect(splitPane.requestInsertPane("preview", 1, {
            minSizePx: 180
        })).toBe(true);
        expect(splitPane.getPaneIds()).toEqual(["start", "preview", "end"]);
        expect(splitPane.getPaneMinSizePx("preview")).toBe(180);

        expect(splitPane.requestRemovePane("preview")).toBe(true);
        expect(splitPane.getPaneIds()).toEqual(["start", "end"]);
    });

    it("collapses and restores min-zero panes through the root api", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0,
                maxSizePx: 420
            }, {
                id: "workspace",
                minSizePx: 320
            }, {
                id: "right-reveal",
                sizePx: 320,
                minSizePx: 0,
                maxSizePx: 520
            }]
        });

        expect(splitPane.isPaneVisible("left-reveal")).toBe(false);
        expect(splitPane.isPaneCollapsed("left-reveal")).toBe(true);
        expect(splitPane.isPaneVisible("workspace")).toBe(true);
        expect(splitPane.canCollapsePane("workspace")).toBe(false);

        expect(splitPane.setPaneVisibility("right-reveal", false)).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(0);
        expect(splitPane.isPaneVisible("right-reveal")).toBe(false);

        expect(splitPane.setPaneVisibility("right-reveal", true)).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(320);
        expect(splitPane.isPaneVisible("right-reveal")).toBe(true);

        expect(splitPane.setPaneVisibility("left-reveal", true)).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(240);

        expect(splitPane.setPaneVisibility("workspace", false)).toBe(false);
        expect(splitPane.getPaneSizePx("workspace")).toBe(null);
    });

    it("releases the inner pane size when an edge reveal pane collapses after resize", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0,
                maxSizePx: 420
            }, {
                id: "workspace",
                minSizePx: 320
            }, {
                id: "right-reveal",
                sizePx: 320,
                minSizePx: 0,
                maxSizePx: 520
            }]
        });

        expect(splitPane.applyPaneSizes([{
            paneId: "workspace",
            sizePx: 900
        }, {
            paneId: "right-reveal",
            sizePx: 260
        }])).toBe(true);
        expect(splitPane.getPaneSizePx("workspace")).toBe(900);

        expect(splitPane.setPaneVisibility("right-reveal", false)).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(0);
        expect(splitPane.getPaneSizePx("workspace")).toBe(null);

        expect(splitPane.setPaneVisibility("right-reveal", true)).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(260);

        expect(splitPane.setPaneVisibility("left-reveal", true, {
            sizePx: 180
        })).toBe(true);
        expect(splitPane.applyPaneSizes([{
            paneId: "left-reveal",
            sizePx: 200
        }, {
            paneId: "workspace",
            sizePx: 760
        }])).toBe(true);
        expect(splitPane.getPaneSizePx("workspace")).toBe(760);

        expect(splitPane.setPaneVisibility("left-reveal", false)).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(0);
        expect(splitPane.getPaneSizePx("workspace")).toBe(null);

        expect(splitPane.setPaneVisibility("left-reveal", true)).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(200);
    });

    it("uses pane visibility fallback size only when no remembered size exists", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0,
                maxSizePx: 420
            }, {
                id: "workspace",
                minSizePx: 320
            }]
        });

        expect(splitPane.setPaneVisibility("left-reveal", true, {
            fallbackSizePx: 320
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(320);

        expect(splitPane.setPaneSizePx("left-reveal", 180)).toBe(true);
        expect(splitPane.setPaneVisibility("left-reveal", false)).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(0);

        expect(splitPane.setPaneVisibility("left-reveal", true, {
            fallbackSizePx: 320
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(180);

        expect(splitPane.setPaneVisibility("left-reveal", true, {
            sizePx: 320
        })).toBe(true);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(320);
    });

    it("notifies nested pane children about layout after programmatic pane size changes", () => {
        let previousRequestAnimationFrame = globalThis.requestAnimationFrame;
        let frameCallbacks = [];
        globalThis.requestAnimationFrame = (callback) => {
            frameCallbacks.push(callback);
            return frameCallbacks.length;
        };

        try {
            let splitPane = new SplitPane({
                panes: [{
                    id: "left-reveal",
                    sizePx: 0,
                    minSizePx: 0
                }, {
                    id: "workspace",
                    minSizePx: 320
                }, {
                    id: "right-reveal",
                    sizePx: 280,
                    minSizePx: 0
                }]
            });
            let nested = new SplitPane();
            let tabbedPane = new TabbedPane();
            let hosted = new SplitPane();

            hosted.notifyLayoutChanged = vi.fn(() => true);
            tabbedPane.openContext({
                contextId: "surface",
                title: "Surface",
                content: hosted
            });
            nested.addTo("start", tabbedPane);
            splitPane.addTo("workspace", nested);
            hosted.notifyLayoutChanged.mockClear();

            expect(splitPane.setPaneVisibility("right-reveal", false)).toBe(true);
            expect(frameCallbacks).toHaveLength(1);
            expect(hosted.notifyLayoutChanged).not.toHaveBeenCalled();

            frameCallbacks[0]();

            expect(hosted.notifyLayoutChanged).toHaveBeenCalledTimes(1);
        } finally {
            globalThis.requestAnimationFrame = previousRequestAnimationFrame;
        }
    });

    it("marks collapsed panes in the DOM state contract", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                minSizePx: 120
            }]
        });
        let root = splitPane.getHtml().get();
        let leftPane = getSplitPanePane(root, "left-reveal");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="0"]');

        expect(leftPane.getAttribute("data-ym-state-collapsed")).toBe("true");
        expect(divider.getAttribute("data-ym-state-collapsed-edge")).toBe("true");

        expect(splitPane.setPaneVisibility("left-reveal", true, {
            sizePx: 180
        })).toBe(true);
        expect(leftPane.hasAttribute("data-ym-state-collapsed")).toBe(false);
        expect(leftPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("180px");
        expect(divider.hasAttribute("data-ym-state-collapsed-edge")).toBe(false);
        expect(divider.hasAttribute("data-ym-state-disabled")).toBe(false);
    });

    it("marks the last visible non-reveal pane as fill-available", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                sizePx: 320,
                minSizePx: 120
            }, {
                id: "preview",
                sizePx: 260,
                minSizePx: 120
            }, {
                id: "right-reveal",
                sizePx: 0,
                minSizePx: 0
            }]
        });
        let root = splitPane.getHtml().get();
        let workspacePane = getSplitPanePane(root, "workspace");
        let previewPane = getSplitPanePane(root, "preview");
        let rightRevealPane = getSplitPanePane(root, "right-reveal");

        expect(workspacePane.hasAttribute("data-ym-state-fill-available")).toBe(false);
        expect(previewPane.getAttribute("data-ym-state-fill-available")).toBe("true");
        expect(rightRevealPane.hasAttribute("data-ym-state-fill-available")).toBe(false);

        expect(splitPane.setPaneVisibility("right-reveal", true, {
            sizePx: 220
        })).toBe(true);
        expect(previewPane.getAttribute("data-ym-state-fill-available")).toBe("true");
        expect(rightRevealPane.hasAttribute("data-ym-state-fill-available")).toBe(false);
    });

    it("hides collapsed edge dividers and blocks manual reveal resize", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                sizePx: 320,
                minSizePx: 120
            }, {
                id: "preview",
                sizePx: 260,
                minSizePx: 120
            }, {
                id: "right-reveal",
                sizePx: 0,
                minSizePx: 0
            }]
        });
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let leftDivider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="0"]');
        let middleDivider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="1"]');
        let rightDivider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="2"]');

        expect(leftDivider.getAttribute("data-ym-state-collapsed-edge")).toBe("true");
        expect(leftDivider.getAttribute("data-ym-state-disabled")).toBe("true");
        expect(middleDivider.hasAttribute("data-ym-state-collapsed-edge")).toBe(false);
        expect(middleDivider.hasAttribute("data-ym-state-disabled")).toBe(false);
        expect(rightDivider.getAttribute("data-ym-state-collapsed-edge")).toBe("true");
        expect(rightDivider.getAttribute("data-ym-state-disabled")).toBe("true");

        document.body.appendChild(root);
        splitPane.insertToDocument();

        leftDivider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 180,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 180,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPaneSizePx("left-reveal")).toBe(0);
        expect(requestResizeDivider).not.toHaveBeenCalled();
        expect(root.hasAttribute("data-ym-state-resizing")).toBe(false);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("excludes hidden edge dividers from middle resize geometry", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                sizePx: 320,
                minSizePx: 120
            }, {
                id: "preview",
                sizePx: 260,
                minSizePx: 120
            }, {
                id: "right-reveal",
                sizePx: 0,
                minSizePx: 0
            }]
        });
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let workspacePane = getSplitPanePane(root, "workspace");
        let previewPane = getSplitPanePane(root, "preview");
        let leftDivider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="0"]');
        let middleDivider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="1"]');
        let rightDivider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="2"]');

        root.getBoundingClientRect = () => ({width: 1000, height: 240});
        workspacePane.getBoundingClientRect = () => ({width: 320, height: 180});
        previewPane.getBoundingClientRect = () => ({width: 260, height: 180});
        leftDivider.getBoundingClientRect = () => ({width: 0, height: 6});
        middleDivider.getBoundingClientRect = () => ({width: 6, height: 6});
        rightDivider.getBoundingClientRect = () => ({width: 0, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        middleDivider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 320,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 330,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPaneSizePx("workspace")).toBe(330);
        expect(splitPane.getPaneSizePx("preview")).toBe(664);

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 330,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(1, [{
            paneId: "workspace",
            sizePx: 330
        }, {
            paneId: "preview",
            sizePx: 664
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("requests explicit pane visibility commands when sender is available", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "left-reveal",
                sizePx: 0,
                minSizePx: 0
            }, {
                id: "workspace",
                minSizePx: 320
            }, {
                id: "right-reveal",
                sizePx: 320,
                minSizePx: 0
            }]
        });
        let sent = [];

        splitPane.setRuntimeContract({
            pluginId: "WorkspaceLayoutSplit",
            instanceId: "workspaceLayoutSplit",
            room: "workspace.layout.outer"
        });
        splitPane.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(splitPane.requestTogglePaneVisibility("right-reveal")).toBe(true);
        expect(splitPane.requestTogglePaneVisibility("left-reveal")).toBe(true);
        expect(splitPane.getPaneSizePx("right-reveal")).toBe(320);
        expect(splitPane.getPaneSizePx("left-reveal")).toBe(0);
        expect(sent).toHaveLength(2);
        expect(sent[0]).toMatchObject({
            body: {
                name: SPLIT_PANE_SET_PANE_VISIBILITY,
                family: "command",
                room: "workspace.layout.outer",
                meta: {
                    target: {
                        pluginId: "WorkspaceLayoutSplit",
                        instanceId: "workspaceLayoutSplit"
                    },
                    paneId: "right-reveal",
                    visible: false
                }
            }
        });
        expect(sent[1]).toMatchObject({
            body: {
                name: SPLIT_PANE_SET_PANE_VISIBILITY,
                family: "command",
                room: "workspace.layout.outer",
                meta: {
                    target: {
                        pluginId: "WorkspaceLayoutSplit",
                        instanceId: "workspaceLayoutSplit"
                    },
                    paneId: "left-reveal",
                    visible: true,
                    sizePx: 240
                }
            }
        });

        sent.length = 0;
        expect(splitPane.requestTogglePaneVisibility("left-reveal", {
            fallbackSizePx: 320
        })).toBe(true);
        expect(sent).toHaveLength(1);
        expect(sent[0]).toMatchObject({
            body: {
                name: SPLIT_PANE_SET_PANE_VISIBILITY,
                meta: {
                    paneId: "left-reveal",
                    visible: true,
                    fallbackSizePx: 320
                }
            }
        });
    });

    it("resizes through the divider without recording pointer movement as commands", () => {
        let splitPane = new SplitPane();
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 150,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(290);
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("290px");
        expect(root.getAttribute("data-ym-state-resizing")).toBe("true");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 150,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(0, [{
            paneId: "start",
            sizePx: 290
        }, {
            paneId: "end",
            sizePx: 190
        }]);
        expect(root.hasAttribute("data-ym-state-resizing")).toBe(false);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("locks the active split pane layout while resizing", () => {
        let splitPane = new SplitPane();
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let endPane = getSplitPanePane(root, "end");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 180});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        endPane.getBoundingClientRect = () => ({width: 254, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));

        expect(root.getAttribute("data-ym-state-resize-layout-locked-root")).toBe("true");
        expect(startPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("240px");
        expect(endPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("254px");

        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 130,
            bubbles: true,
            cancelable: true
        }));

        expect(startPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("270px");
        expect(endPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("224px");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 130,
            bubbles: true,
            cancelable: true
        }));

        expect(root.hasAttribute("data-ym-state-resize-layout-locked-root")).toBe(false);
        expect(startPane.hasAttribute("data-ym-state-resize-layout-locked")).toBe(false);
        expect(endPane.hasAttribute("data-ym-state-resize-layout-locked")).toBe(false);
        expect(startPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("");
        expect(endPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("");

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("keeps the last visible divider size when mouseup has a different coordinate", () => {
        let splitPane = new SplitPane();
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 150,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(290);

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 220,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(290);
        expect(requestResizeDivider).toHaveBeenCalledWith(0, [{
            paneId: "start",
            sizePx: 290
        }, {
            paneId: "end",
            sizePx: 190
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("does not resize or commit when the divider is clicked without movement", () => {
        let splitPane = new SplitPane();
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 160,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(null);
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("");
        expect(requestResizeDivider).not.toHaveBeenCalled();
        expect(root.hasAttribute("data-ym-state-resizing")).toBe(false);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("preserves descendant split pane sizes after releasing an ancestor resize", () => {
        let outerSplitPane = new SplitPane({
            orientation: "vertical",
            panes: [{
                id: "top",
                sizePx: 220,
                minSizePx: 80
            }, {
                id: "bottom",
                sizePx: 240,
                minSizePx: 80
            }]
        });
        let innerSplitPane = new SplitPane({
            orientation: "horizontal",
            panes: [{
                id: "left",
                sizePx: 260,
                minSizePx: 80
            }, {
                id: "right",
                sizePx: 260,
                minSizePx: 80
            }]
        });

        outerSplitPane.addTo("top", innerSplitPane);
        outerSplitPane.transform(outerSplitPane);

        let outerRoot = outerSplitPane.getHtml().get();
        let outerTopPane = getSplitPanePane(outerRoot, "top");
        let outerBottomPane = getSplitPanePane(outerRoot, "bottom");
        let outerDivider = Array.from(outerRoot.children)
            .find((element) => element.getAttribute("data-ym-role") === "split-pane-divider");
        let innerRoot = innerSplitPane.getHtml().get();
        let innerLeftPane = getSplitPanePane(innerRoot, "left");
        let innerRightPane = getSplitPanePane(innerRoot, "right");

        outerRoot.getBoundingClientRect = () => ({width: 700, height: 500});
        outerTopPane.getBoundingClientRect = () => ({width: 700, height: 220});
        outerBottomPane.getBoundingClientRect = () => ({width: 700, height: 240});
        outerDivider.getBoundingClientRect = () => ({width: 6, height: 6});
        innerRoot.getBoundingClientRect = () => ({width: 700, height: 220});
        innerLeftPane.getBoundingClientRect = () => ({width: 330, height: 220});
        innerRightPane.getBoundingClientRect = () => ({width: 360, height: 220});

        document.body.appendChild(outerRoot);
        outerSplitPane.insertToDocument();

        outerDivider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientY: 120,
            bubbles: true,
            cancelable: true
        }));

        expect(innerRoot.getAttribute("data-ym-state-resize-layout-locked-root")).toBe("true");
        expect(innerLeftPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("330px");
        expect(innerRightPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("360px");

        document.dispatchEvent(new MouseEvent("mousemove", {
            clientY: 160,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mouseup", {
            clientY: 160,
            bubbles: true,
            cancelable: true
        }));

        expect(innerRoot.hasAttribute("data-ym-state-resize-layout-locked-root")).toBe(false);
        expect(innerLeftPane.hasAttribute("data-ym-state-resize-layout-locked")).toBe(false);
        expect(innerRightPane.hasAttribute("data-ym-state-resize-layout-locked")).toBe(false);
        expect(innerLeftPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("");
        expect(innerRightPane.style.getPropertyValue("--studio-split-pane-resize-lock-size")).toBe("");
        expect(innerLeftPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("330px");
        expect(innerRightPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("360px");

        outerSplitPane.removeFromDocument();
        if (outerRoot.parentNode != null) {
            outerRoot.parentNode.removeChild(outerRoot);
        }
    });

    it("resizes the adjacent panes for a non-first divider", () => {
        let splitPane = new SplitPane({
            panes: [{
                id: "workspace",
                sizePx: 300,
                minSizePx: 120
            }, {
                id: "preview",
                sizePx: 200,
                minSizePx: 80
            }, {
                id: "inspector",
                sizePx: 220,
                minSizePx: 90
            }]
        });
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let previewPane = getSplitPanePane(root, "preview");
        let inspectorPane = getSplitPanePane(root, "inspector");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"][data-ym-divider-index="1"]');

        previewPane.getBoundingClientRect = () => ({width: 200, height: 180});
        inspectorPane.getBoundingClientRect = () => ({width: 220, height: 180});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 200,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 250,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPaneSizePx("workspace")).toBe(300);
        expect(splitPane.getPaneSizePx("preview")).toBe(250);
        expect(splitPane.getPaneSizePx("inspector")).toBe(170);
        expect(previewPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("250px");
        expect(inspectorPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("170px");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 250,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(1, [{
            paneId: "preview",
            sizePx: 250
        }, {
            paneId: "inspector",
            sizePx: 170
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("keeps the secondary pane reachable when the divider is dragged past the container edge", () => {
        let splitPane = new SplitPane();
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 240});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 900,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(414);
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("414px");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 900,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(0, [{
            paneId: "start",
            sizePx: 414
        }, {
            paneId: "end",
            sizePx: 80
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("starts divider resize from the visible pane size when the model size is clamped by layout", () => {
        let splitPane = new SplitPane({
            primarySizePx: 1000,
            minEndSizePx: 120
        });
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 240});
        startPane.getBoundingClientRect = () => ({width: 374, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 80,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(354);
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("354px");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 80,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(0, [{
            paneId: "start",
            sizePx: 354
        }, {
            paneId: "end",
            sizePx: 140
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("uses configured start/end bounds when resizing with the divider", () => {
        let splitPane = new SplitPane({
            minStartSizePx: 160,
            minEndSizePx: 180,
            maxStartSizePx: 360
        });
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 500, height: 240});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 900,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(314);
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-size")).toBe("314px");

        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: -900,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getPrimarySizePx()).toBe(160);

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: -900,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(0, [{
            paneId: "start",
            sizePx: 160
        }, {
            paneId: "end",
            sizePx: 334
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

    it("does not apply a hidden max start bound when maxStartSizePx is not configured", () => {
        let splitPane = new SplitPane({
            minEndSizePx: 10
        });
        let requestResizeDivider = vi.spyOn(splitPane, "requestResizeDivider");
        let root = splitPane.getHtml().get();
        let startPane = getSplitPanePane(root, "start");
        let divider = root.querySelector('[data-ym-role="split-pane-divider"]');

        root.getBoundingClientRect = () => ({width: 2600, height: 240});
        startPane.getBoundingClientRect = () => ({width: 240, height: 180});
        divider.getBoundingClientRect = () => ({width: 6, height: 6});
        document.body.appendChild(root);
        splitPane.insertToDocument();

        divider.dispatchEvent(new MouseEvent("mousedown", {
            button: 0,
            clientX: 100,
            bubbles: true,
            cancelable: true
        }));
        document.dispatchEvent(new MouseEvent("mousemove", {
            clientX: 3000,
            bubbles: true,
            cancelable: true
        }));

        expect(splitPane.getMaxStartSizePx()).toBe(null);
        expect(splitPane.getPrimarySizePx()).toBe(2584);
        expect(startPane.style.getPropertyValue("--studio-split-pane-pane-max-size")).toBe("none");

        document.dispatchEvent(new MouseEvent("mouseup", {
            clientX: 3000,
            bubbles: true,
            cancelable: true
        }));

        expect(requestResizeDivider).toHaveBeenCalledWith(0, [{
            paneId: "start",
            sizePx: 2584
        }, {
            paneId: "end",
            sizePx: 10
        }]);

        splitPane.removeFromDocument();
        if (root.parentNode != null) {
            root.parentNode.removeChild(root);
        }
    });

});
