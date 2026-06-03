// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import HtmlSurface from "../../src/components/HtmlSurface.js";
import {
    HTML_SURFACE_CLEAR_SELECTION,
    HTML_SURFACE_COMMAND_FAMILY,
    HTML_SURFACE_FACT_FAMILY,
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
    HTML_SURFACE_SELECT_NODE,
    HTML_SURFACE_SELECTION_CHANGED
} from "../../src/components/HtmlSurfaceIntentNames.js";

function createComponentTestEnvironment(config) {
    return {
        getDefinition() {
            return config;
        }
    };
}

function getFrame(surface) {
    return surface.getHtml().get().querySelector('[data-ym-role="html-surface-frame"]');
}

describe("HtmlSurface", () => {

    it("keeps html surface state in the model and renders iframe selection metadata", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><section data-ym-node-id="hero">Hero</section></main>',
            viewportId: "preview",
            resourceUri: "page:/home"
        });

        expect(surface.getDocumentHtml()).toContain("data-ym-node-id");
        expect(surface.getViewportId()).toBe("preview");
        expect(surface.getResourceUri()).toBe("page:/home");
        expect(surface.selectNodeById("hero")).toBe(true);
        expect(surface.getSelectedNodeId()).toBe("hero");

        let root = surface.getHtml().get();
        expect(root.getAttribute("data-ym-selected-node-id")).toBe("hero");
        expect(root.getAttribute("data-ym-viewport-id")).toBe("preview");
        expect(root.getAttribute("data-ym-resource-uri")).toBe("page:/home");
        expect(getFrame(surface).getAttribute("srcdoc")).toContain("Hero");
        expect(surface.toConfig().state).toEqual({
            documentHtml: '<main><section data-ym-node-id="hero">Hero</section></main>',
            selectedNodeId: "hero",
            viewportId: "preview",
            resourceUri: "page:/home"
        });
    });

    it("refreshes iframe selection overlay on layout notifications", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><section data-ym-node-id="hero">Hero</section></main>'
        });
        let syncSelectionOverlay = vi.spyOn(surface.getUI(), "syncSelectionOverlay").mockReturnValue(true);

        try {
            expect(surface.notifyLayoutChanged()).toBe(true);
            expect(syncSelectionOverlay).toHaveBeenCalledWith(surface);
        } finally {
            syncSelectionOverlay.mockRestore();
        }
    });

    it("builds from config state without requiring product-specific page-builder code", () => {
        let surface = new HtmlSurface();

        surface.buildFromEnvironment(createComponentTestEnvironment({
            component: "HtmlSurface",
            state: {
                documentHtml: '<article data-ym-node-id="card">Card</article>',
                selectedNodeId: "card",
                viewportId: "canvas",
                resourceUri: "page:/landing",
                allowScripts: true
            }
        }));

        expect(surface.allowsScripts()).toBe(true);
        expect(getFrame(surface).getAttribute("sandbox")).toBe("allow-same-origin allow-scripts");
        expect(surface.toConfig().state.allowScripts).toBe(true);
        expect(surface.getSelectedNodeId()).toBe("card");
        expect(surface.getSelectionDescriptor()).toEqual({
            nodeId: "card",
            previousNodeId: null,
            nodeDescriptor: {
                nodeId: "card",
                tagName: "article",
                attributes: {
                    "data-ym-node-id": "card"
                },
                textContent: "Card",
                parentNodeId: null,
                path: ["card"]
            },
            previousNodeDescriptor: null,
            viewportId: "canvas",
            resourceUri: "page:/landing"
        });
    });

    it("keeps iframe scripts sandboxed unless explicitly enabled", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><script>window.__ran = true;</script></main>'
        });
        let frame = getFrame(surface);

        expect(surface.allowsScripts()).toBe(false);
        expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
        expect(surface.toConfig().state.allowScripts).toBeUndefined();

        expect(surface.setAllowScripts(true)).toBe(true);
        expect(surface.allowsScripts()).toBe(true);
        expect(frame.getAttribute("sandbox")).toBe("allow-same-origin allow-scripts");
        expect(surface.toConfig().state.allowScripts).toBe(true);
    });

    it("describes selected html nodes without exposing iframe DOM", () => {
        let surface = new HtmlSurface({
            documentHtml: [
                '<main>',
                '<section data-ym-node-id="hero">',
                '<article class="card featured" data-ym-node-id="card">',
                'Hello <strong>world</strong>',
                '</article>',
                '</section>',
                '</main>'
            ].join("")
        });

        expect(surface.selectNodeById("card")).toBe(true);
        expect(surface.getNodeDescriptorById("card")).toEqual({
            nodeId: "card",
            tagName: "article",
            attributes: {
                class: "card featured",
                "data-ym-node-id": "card"
            },
            textContent: "Hello world",
            parentNodeId: "hero",
            path: ["hero", "card"]
        });
        expect(surface.getSelectedNodeDescriptor()).toEqual(surface.getNodeDescriptorById("card"));
        expect(surface.getNodeDescriptorById("missing")).toBe(null);
    });

    it("patches html node attributes through root api and keeps node identity stable", () => {
        let surface = new HtmlSurface({
            documentHtml: [
                '<main>',
                '<section data-ym-node-id="hero" class="old" data-old="yes">Hero</section>',
                '</main>'
            ].join("")
        });
        let sent = [];
        surface.setRuntimeContract({
            pluginId: "HtmlSurface",
            instanceId: "mainSurface",
            room: "workspace.page"
        });
        surface.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(surface.selectNodeById("hero")).toBe(true);
        sent.length = 0;

        expect(surface.patchNodeAttributes("hero", {
            set: {
                class: "new",
                "data-component": "promo",
                "data-ym-node-id": "broken"
            },
            remove: ["data-old"]
        })).toBe(true);
        expect(surface.getSelectedNodeDescriptor()).toMatchObject({
            nodeId: "hero",
            attributes: {
                class: "new",
                "data-component": "promo",
                "data-ym-node-id": "hero"
            }
        });
        expect(surface.getSelectedNodeDescriptor().attributes["data-old"]).toBeUndefined();
        expect(getFrame(surface).getAttribute("srcdoc")).toContain('data-component="promo"');
        expect(getFrame(surface).getAttribute("srcdoc")).not.toContain('data-old="yes"');

        expect(sent).toHaveLength(1);
        expect(sent[0].body).toMatchObject({
            name: HTML_SURFACE_SELECTION_CHANGED,
            family: HTML_SURFACE_FACT_FAMILY,
            room: "workspace.page",
            meta: {
                nodeId: "hero",
                previousNodeId: "hero",
                nodeDescriptor: {
                    attributes: {
                        class: "new",
                        "data-component": "promo",
                        "data-ym-node-id": "hero"
                    }
                }
            }
        });
    });

    it("sends semantic runtime commands for selection requests", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><section data-ym-node-id="hero">Hero</section></main>',
            viewportId: "preview",
            resourceUri: "page:/home"
        });
        let sent = [];
        surface.setRuntimeContract({
            pluginId: "HtmlSurface",
            instanceId: "mainSurface",
            room: "workspace.page"
        });
        surface.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(surface.requestSelectNode("hero")).toBe(true);
        expect(surface.getSelectedNodeId()).toBe(null);
        expect(surface.requestClearSelection()).toBe(true);
        expect(surface.requestPatchNodeAttributes("hero", {
            set: {
                "data-component": "promo"
            }
        })).toBe(true);

        expect(sent).toHaveLength(3);
        expect(sent[0].body).toMatchObject({
            name: HTML_SURFACE_SELECT_NODE,
            family: HTML_SURFACE_COMMAND_FAMILY,
            room: "workspace.page",
            semantic: "semantic",
            transient: false,
            meta: {
                nodeId: "hero",
                nodeDescriptor: {
                    nodeId: "hero",
                    tagName: "section",
                    attributes: {
                        "data-ym-node-id": "hero"
                    },
                    textContent: "Hero",
                    parentNodeId: null,
                    path: ["hero"]
                },
                viewportId: "preview",
                resourceUri: "page:/home",
                target: {
                    pluginId: "HtmlSurface",
                    instanceId: "mainSurface"
                }
            }
        });
        expect(sent[1].body).toMatchObject({
            name: HTML_SURFACE_CLEAR_SELECTION,
            family: HTML_SURFACE_COMMAND_FAMILY,
            room: "workspace.page",
            meta: {
                viewportId: "preview",
                resourceUri: "page:/home",
                target: {
                    pluginId: "HtmlSurface",
                    instanceId: "mainSurface"
                }
            }
        });
        expect(sent[2].body).toMatchObject({
            name: HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
            family: HTML_SURFACE_COMMAND_FAMILY,
            room: "workspace.page",
            semantic: "semantic",
            transient: false,
            meta: {
                nodeId: "hero",
                patch: {
                    set: {
                        "data-component": "promo"
                    },
                    remove: []
                },
                target: {
                    pluginId: "HtmlSurface",
                    instanceId: "mainSurface"
                }
            }
        });
    });

    it("publishes a selection fact when the root api changes selection", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><section data-ym-node-id="hero">Hero</section></main>',
            viewportId: "preview",
            resourceUri: "page:/home"
        });
        let sent = [];
        surface.setRuntimeContract({
            pluginId: "HtmlSurface",
            instanceId: "mainSurface",
            room: "workspace.page"
        });
        surface.setSender({
            sendMessage(message) {
                sent.push(message);
                return true;
            }
        });

        expect(surface.selectNodeById("hero")).toBe(true);
        expect(surface.selectNodeById("hero")).toBe(false);
        expect(surface.clearSelection()).toBe(true);

        expect(sent).toHaveLength(2);
        expect(sent[0].body).toMatchObject({
            name: HTML_SURFACE_SELECTION_CHANGED,
            family: HTML_SURFACE_FACT_FAMILY,
            room: "workspace.page",
            semantic: "semantic",
            transient: false,
            meta: {
                nodeId: "hero",
                previousNodeId: null,
                nodeDescriptor: {
                    nodeId: "hero",
                    tagName: "section",
                    attributes: {
                        "data-ym-node-id": "hero"
                    },
                    textContent: "Hero",
                    parentNodeId: null,
                    path: ["hero"]
                },
                previousNodeDescriptor: null,
                viewportId: "preview",
                resourceUri: "page:/home"
            }
        });
        expect(sent[1].body.meta).toMatchObject({
            nodeId: null,
            previousNodeId: "hero",
            nodeDescriptor: null,
            previousNodeDescriptor: {
                nodeId: "hero"
            }
        });
    });

    it("delegates iframe clicks through the selection request api", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><section data-ym-node-id="hero">Hero</section></main>'
        });
        let requestSelectNode = vi.spyOn(surface, "requestSelectNode").mockReturnValue(true);
        let requestClearSelection = vi.spyOn(surface, "requestClearSelection").mockReturnValue(true);

        document.body.appendChild(surface.getHtml().get());
        surface.insertToDocument();
        surface.getUI().installDomListeners(surface);
        surface.transform(surface);

        let frame = getFrame(surface);
        let frameDocument = frame.contentDocument;
        let node = frameDocument.querySelector('[data-ym-node-id="hero"]');
        node.dispatchEvent(new frame.contentWindow.MouseEvent("click", {
            bubbles: true,
            cancelable: true
        }));
        frameDocument.body.dispatchEvent(new frame.contentWindow.MouseEvent("click", {
            bubbles: true,
            cancelable: true
        }));
        surface.getUI().uninstallDomListeners(surface);
        surface.removeFromDocument();
        document.body.innerHTML = "";

        expect(requestSelectNode).toHaveBeenCalledWith("hero");
        expect(requestClearSelection).toHaveBeenCalledTimes(1);
    });
});
