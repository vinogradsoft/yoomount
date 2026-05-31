// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import HtmlSelectionInspector from "../../src/components/HtmlSelectionInspector.js";
import HtmlSelectionInspectorTransportAdapter from "../../src/components/transport/HtmlSelectionInspectorTransportAdapter.js";
import {HTML_SURFACE_SELECTION_CHANGED} from "../../src/components/HtmlSurfaceIntentNames.js";

function createSelectionDescriptor(nodeId = "features") {
    return {
        nodeId: nodeId,
        previousNodeId: "hero",
        nodeDescriptor: {
            nodeId: nodeId,
            tagName: "section",
            attributes: {
                class: "features",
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

    it("subscribes to HtmlSurface selection facts through its runtime room", () => {
        let inspector = new HtmlSelectionInspector();
        inspector.setRuntimeRoom("workspace.page.surface");
        let adapter = new HtmlSelectionInspectorTransportAdapter(inspector);

        expect(adapter.getTransportMessageDescriptors()).toMatchObject({
            accept: {},
            publish: {},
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
