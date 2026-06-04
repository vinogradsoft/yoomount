// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";
import EditorShell from "../../src/components/EditorShell.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";
import TabbedPane from "../../src/components/TabbedPane.js";

describe("EditorShell", () => {

    it("syncs stored tab header controls to the attached tab api and clears the previous api on detach", () => {
        let shell = new EditorShell();
        let button = {
            getParent() {
                return null;
            }
        };
        let firstApi = {
            setHeaderControls: vi.fn(),
            clearHeaderControls: vi.fn()
        };
        let secondApi = {
            setHeaderControls: vi.fn(),
            clearHeaderControls: vi.fn()
        };

        shell.setTabHeaderControls([button]);
        shell.setTabApi(firstApi);

        expect(firstApi.setHeaderControls).toHaveBeenCalledWith([button]);
        expect(shell.getTabHeaderControls()).toEqual([button]);

        shell.setTabApi(secondApi);

        expect(firstApi.clearHeaderControls).toHaveBeenCalledTimes(1);
        expect(secondApi.setHeaderControls).toHaveBeenCalledWith([button]);

        shell.clearTabHeaderControls();

        expect(secondApi.clearHeaderControls).toHaveBeenCalledTimes(1);
        expect(shell.getTabHeaderControls()).toEqual([]);
    });

    it("is a visual component factory target with an editor child role", () => {
        let factory = new ComponentFactory();
        let shell = factory.create("EditorShell");
        let host = new ExternalPluginHost();

        shell.addTo("editor", host);
        shell.transform(shell);

        let root = shell.getHtml().get();
        let content = root.querySelector('[data-ym-role="editor-shell-content"]');

        expect(shell).toBeInstanceOf(EditorShell);
        expect(root.matches('[data-ym-role="editor-shell-root"]')).toBe(true);
        expect(content.contains(host.getHtml().get())).toBe(true);
        expect(host.getRole()).toBe("editor");
    });

    it("stores active context snapshots for shared editor content hosts", () => {
        let shell = new EditorShell();
        let context = {
            contextId: "markdown",
            title: "Markdown",
            contextData: {
                path: "README.md"
            }
        };

        shell.setActiveContext(context);
        context.contextData.path = "changed.md";

        expect(shell.getActiveContext()).toEqual({
            contextId: "markdown",
            title: "Markdown",
            contextData: {
                path: "README.md"
            }
        });
    });

    it("creates a split peer shell through editor children that support split views", () => {
        let shell = new EditorShell();
        let splitChild = new ExternalPluginHost();
        let child = new ExternalPluginHost();

        shell.setRuntimeContract({
            pluginId: "MarkdownEditorShell",
            instanceId: "markdownEditorShell",
            room: "workspace.editor"
        });
        child.createSplitView = vi.fn(() => splitChild);
        shell.addTo("editor", child);

        let sourceDescriptor = {
            contextId: "readme",
            label: "README.md",
            contextData: {
                resourceUri: "dev://markdown/readme.md",
                language: "markdown"
            }
        };
        let peer = shell.createSplitView({
            targetContextId: "readme-split",
            sourceDescriptor: sourceDescriptor
        });

        expect(peer).toBeInstanceOf(EditorShell);
        expect(peer).not.toBe(shell);
        expect(peer.getRuntimeIdentity()).toMatchObject({
            pluginId: "MarkdownEditorShell",
            instanceId: "markdownEditorShell-readme-split",
            room: "workspace.editor"
        });
        expect(peer.getChildrenInRole("editor")).toEqual([splitChild]);
        expect(peer.getActiveContext()).toMatchObject({
            tabId: "readme-split",
            descriptor: {
                contextId: "readme-split",
                label: "README.md"
            },
            contextData: {
                resourceUri: "dev://markdown/readme.md",
                language: "markdown"
            }
        });
        expect(child.createSplitView).toHaveBeenCalledWith(expect.objectContaining({
            targetContextId: "readme-split",
            sourceDescriptor: sourceDescriptor,
            sourceShell: shell,
            ownerShell: peer
        }));
    });

    it("keeps live context handles while snapshotting context data", () => {
        let shell = new EditorShell();
        let tabApi = {
            close: vi.fn()
        };
        let context = {
            tabId: "markdown",
            tabApi: tabApi,
            contentComponent: shell,
            contextData: {
                path: "README.md"
            }
        };
        context.self = context;

        shell.setActiveContext(context);
        context.contextData.path = "changed.md";

        let snapshot = shell.getActiveContext();

        expect(snapshot.contextData.path).toBe("README.md");
        expect(snapshot.tabApi.close).toBe(tabApi.close);
        expect(snapshot.contentComponent).toBe(shell);
        expect(snapshot.self).toBe(snapshot);
    });

    it("receives tab context snapshots from TabbedPane hosted content", () => {
        let tabbedPane = new TabbedPane();
        let shell = new EditorShell();

        tabbedPane.openContext({
            contextId: "markdown-readme",
            title: "README.md",
            contextData: {
                path: "README.md"
            },
            content: shell,
            select: true
        });

        let initialContext = shell.getActiveContext();

        expect(initialContext).toMatchObject({
            tabId: "markdown-readme",
            descriptor: {
                contextId: "markdown-readme",
                label: "README.md"
            },
            contextData: {
                path: "README.md"
            }
        });
        expect(initialContext.contentComponent).toBe(shell);
        expect(initialContext.tabApi.getContextId()).toBe("markdown-readme");

        initialContext.contextData.path = "mutated.md";
        expect(shell.getActiveContext().contextData.path).toBe("README.md");

        tabbedPane.updateContext("markdown-readme", {
            title: "README updated",
            contextData: {
                path: "README.updated.md"
            }
        });

        expect(shell.getActiveContext()).toMatchObject({
            tabId: "markdown-readme",
            descriptor: {
                contextId: "markdown-readme",
                label: "README updated"
            },
            contextData: {
                path: "README.updated.md"
            }
        });
    });

    it("passes active editor context to direct editor children", () => {
        let shell = new EditorShell();
        let host = new ExternalPluginHost();

        shell.setActiveContext({
            tabId: "markdown-readme",
            contextData: {
                path: "README.md"
            }
        });
        shell.addTo("editor", host);

        expect(host.getOwnerContext()).toMatchObject({
            tabId: "markdown-readme",
            contextData: {
                path: "README.md"
            }
        });

        shell.setActiveContext({
            tabId: "markdown-changelog",
            contextData: {
                path: "CHANGELOG.md"
            }
        });

        let ownerContext = host.getOwnerContext();
        ownerContext.contextData.path = "mutated.md";

        expect(host.getOwnerContext()).toMatchObject({
            tabId: "markdown-changelog",
            contextData: {
                path: "CHANGELOG.md"
            }
        });

        shell.setActiveContext(null);
        expect(host.getOwnerContext()).toBe(null);
    });

    it("forwards layout notifications to mounted editor children", () => {
        let shell = new EditorShell();
        let child = new ExternalPluginHost();

        child.notifyLayoutChanged = vi.fn(() => true);
        shell.addTo("editor", child);

        expect(shell.notifyLayoutChanged()).toBe(true);
        expect(child.notifyLayoutChanged).toHaveBeenCalledTimes(1);
    });

});
