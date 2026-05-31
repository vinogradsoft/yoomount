// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import HtmlSelectionInspector from "../../src/components/HtmlSelectionInspector.js";
import HtmlSelectionInspectorTransportAdapter from "../../src/components/transport/HtmlSelectionInspectorTransportAdapter.js";
import {
    HTML_SURFACE_COMMAND_FAMILY,
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
    HTML_SURFACE_SELECTION_CHANGED
} from "../../src/components/HtmlSurfaceIntentNames.js";

function createSelectionDescriptor(nodeId = "features") {
    return {
        nodeId: nodeId,
        previousNodeId: "hero",
        nodeDescriptor: {
            nodeId: nodeId,
            tagName: "section",
            attributes: {
                class: "features",
                "data-component": "old-feature",
                "data-ym-node-id": nodeId
            },
            textContent: "Feature A Feature B",
            parentNodeId: "main",
            path: ["main", nodeId]
        },
        previousNodeDescriptor: {
            nodeId: "hero",
            tagName: "section",
            attributes: {
                "data-ym-node-id": "hero"
            },
            textContent: "Hero",
            parentNodeId: null,
            path: ["hero"]
        },
        viewportId: "desktop-preview",
        resourceUri: "page://studio/home"
    };
}

function getRoot(component) {
    return component.getHtml().get();
}

describe("HtmlSelectionInspector", () => {

    it("stores and renders HtmlSurface selection descriptors", () => {
        let inspector = new HtmlSelectionInspector();

        expect(inspector.getSelectionDescriptor()).toBe(null);
        expect(getRoot(inspector).getAttribute("data-ym-state-empty")).toBe("true");

        expect(inspector.setSelectionDescriptor(createSelectionDescriptor())).toBe(true);
        expect(inspector.getSelectedNodeDescriptor()).toMatchObject({
            nodeId: "features",
            tagName: "section",
            path: ["main", "features"]
        });

        let root = getRoot(inspector);
        expect(root.getAttribute("data-ym-state-empty")).toBe("false");
        expect(root.getAttribute("data-ym-selected-node-id")).toBe("features");
        expect(root.querySelector('[data-ym-role="html-selection-inspector-summary"]').textContent)
            .toBe("<section> #features");
        expect(root.textContent).toContain("page://studio/home");
        expect(root.textContent).toContain("Feature A Feature B");

        expect(inspector.clearSelectionDescriptor()).toBe(true);
        expect(inspector.getSelectionDescriptor()).toBe(null);
        expect(root.getAttribute("data-ym-state-empty")).toBe("true");
    });

    it("stores a target surface and requests attribute patches through runtime commands", () => {
        let inspector = new HtmlSelectionInspector();
        let sent = [];
        inspector.setRuntimeContract({
            pluginId: "HtmlSelectionInspector",
            instanceId: "pageSelectionInspector",
            room: "workspace.page.surface"
        });
        inspector.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(inspector.setSurfaceTarget({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        })).toBe(true);
        expect(inspector.getSurfaceTarget()).toEqual({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        });
        expect(inspector.setSelectionDescriptor(createSelectionDescriptor())).toBe(true);
        expect(inspector.canPatchSelection()).toBe(true);
        expect(inspector.requestPatchSelectedNodeAttributes({
            set: {
                "data-component": "feature-list"
            }
        })).toBe(true);

        expect(sent).toHaveLength(1);
        expect(sent[0].body).toMatchObject({
            name: HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
            family: HTML_SURFACE_COMMAND_FAMILY,
            room: "workspace.page.surface",
            semantic: "semantic",
            transient: false,
            meta: {
                target: {
                    pluginId: "PagePreviewSurface",
                    instanceId: "pagePreviewSurface"
                },
                nodeId: "features",
                patch: {
                    set: {
                        "data-component": "feature-list"
                    },
                    remove: []
                }
            }
        });
        expect(inspector.toConfig().state.surfaceTarget).toEqual({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        });
    });

    it("lets the inspector UI patch data-component for the selected HtmlSurface node", () => {
        let inspector = new HtmlSelectionInspector();
        let sent = [];
        inspector.setRuntimeContract({
            pluginId: "HtmlSelectionInspector",
            instanceId: "pageSelectionInspector",
            room: "workspace.page.surface"
        });
        inspector.setSurfaceTarget({
            pluginId: "PagePreviewSurface",
            instanceId: "pagePreviewSurface"
        });
        inspector.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });
        inspector.setSelectionDescriptor(createSelectionDescriptor());

        let root = getRoot(inspector);
        let input = root.querySelector('[data-ym-role="html-selection-inspector-attribute-value"]');
        let form = root.querySelector('[data-ym-role="html-selection-inspector-patch"]');
        let apply = root.querySelector('[data-ym-role="html-selection-inspector-apply"]');
        expect(input).toBeInstanceOf(HTMLInputElement);
        expect(form).toBeInstanceOf(HTMLFormElement);
        expect(apply).toBeInstanceOf(HTMLButtonElement);
        expect(input.disabled).toBe(false);
        expect(apply.disabled).toBe(false);
        expect(input.value).toBe("old-feature");

        inspector.getUI().installDomListeners(inspector);
        input.value = "feature-list";
        form.dispatchEvent(new Event("submit", {
            bubbles: true,
            cancelable: true
        }));
        inspector.getUI().uninstallDomListeners(inspector);

        expect(sent).toHaveLength(1);
        expect(sent[0].body.meta).toMatchObject({
            target: {
                pluginId: "PagePreviewSurface",
                instanceId: "pagePreviewSurface"
            },
            nodeId: "features",
            patch: {
                set: {
                    "data-component": "feature-list"
                },
                remove: []
            }
        });
    });

    it("subscribes to HtmlSurface selection facts through its runtime room", () => {
        let inspector = new HtmlSelectionInspector();
        inspector.setRuntimeRoom("workspace.page.surface");
        let adapter = new HtmlSelectionInspectorTransportAdapter(inspector);

        expect(adapter.getTransportMessageDescriptors()).toMatchObject({
            accept: {},
            publish: {
                [HTML_SURFACE_PATCH_NODE_ATTRIBUTES]: {
                    family: "command",
                    room: "workspace.page.surface"
                }
            },
            subscribe: {
                [HTML_SURFACE_SELECTION_CHANGED]: {
                    family: "fact",
                    room: "workspace.page.surface",
                    scope: "exact"
                }
            }
        });

        expect(adapter.getTransportHandlers().subscribe[HTML_SURFACE_SELECTION_CHANGED]({
            name: HTML_SURFACE_SELECTION_CHANGED,
            family: "fact",
            room: "workspace.page.surface",
            meta: createSelectionDescriptor()
        })).toBe(true);
        expect(inspector.getSelectionDescriptor()).toMatchObject({
            nodeId: "features",
            nodeDescriptor: {
                tagName: "section"
            }
        });
    });
});
