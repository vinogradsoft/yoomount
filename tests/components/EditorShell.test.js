// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import ComponentFactory from "../../src/bootstrap/ComponentFactory.js";
import EditorShell from "../../src/components/EditorShell.js";
import ExternalPluginHost from "../../src/components/ExternalPluginHost.js";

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

    it("forwards layout notifications to mounted editor children", () => {
        let shell = new EditorShell();
        let child = new ExternalPluginHost();

        child.notifyLayoutChanged = vi.fn(() => true);
        shell.addTo("editor", child);

        expect(shell.notifyLayoutChanged()).toBe(true);
        expect(child.notifyLayoutChanged).toHaveBeenCalledTimes(1);
    });

});
