// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import HtmlSurface from "../../../src/components/HtmlSurface.js";
import {
    HTML_SURFACE_CLEAR_SELECTION,
    HTML_SURFACE_COMMAND_FAMILY,
    HTML_SURFACE_PATCH_NODE_ATTRIBUTES,
    HTML_SURFACE_SELECT_NODE,
    HTML_SURFACE_SELECTION_CHANGED,
    resolveHtmlSurfaceCommandDescriptor,
    resolveHtmlSurfaceFactDescriptor
} from "../../../src/components/HtmlSurfaceIntentNames.js";
import HtmlSurfaceTransportAdapter from "../../../src/components/transport/HtmlSurfaceTransportAdapter.js";

describe("HtmlSurfaceTransportAdapter", () => {

    it("declares surface selection commands and facts", () => {
        [
            HTML_SURFACE_SELECT_NODE,
            HTML_SURFACE_CLEAR_SELECTION,
            HTML_SURFACE_PATCH_NODE_ATTRIBUTES
        ].forEach((name) => {
            expect(resolveHtmlSurfaceCommandDescriptor(name)).toEqual({
                family: HTML_SURFACE_COMMAND_FAMILY,
                semantic: "semantic",
                transient: false,
                recordable: true,
                replayable: true
            });
        });
        expect(resolveHtmlSurfaceFactDescriptor(HTML_SURFACE_SELECTION_CHANGED)).toEqual({
            family: "fact",
            semantic: "semantic",
            transient: false
        });

        let adapter = new HtmlSurfaceTransportAdapter(new HtmlSurface());
        expect(adapter.getTransportMessageDescriptors().accept[HTML_SURFACE_SELECT_NODE]).toMatchObject({
            family: "command",
            semantic: "semantic",
            transient: false
        });
        expect(adapter.getTransportMessageDescriptors().accept[HTML_SURFACE_PATCH_NODE_ATTRIBUTES]).toMatchObject({
            family: "command",
            semantic: "semantic",
            transient: false
        });
        expect(adapter.getTransportMessageDescriptors().publish[HTML_SURFACE_SELECTION_CHANGED]).toMatchObject({
            family: "fact",
            semantic: "semantic",
            transient: false
        });
    });

    it("selects and clears nodes through the root api", () => {
        let surface = new HtmlSurface();
        let adapter = new HtmlSurfaceTransportAdapter(surface);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[HTML_SURFACE_SELECT_NODE]({
            meta: {
                nodeId: "hero"
            }
        })).toBe(true);
        expect(surface.getSelectedNodeId()).toBe("hero");

        expect(handlers[HTML_SURFACE_SELECT_NODE]({
            meta: {
                nodeId: "hero"
            }
        })).toBe(true);
        expect(handlers[HTML_SURFACE_CLEAR_SELECTION]({
            meta: {}
        })).toBe(true);
        expect(surface.getSelectedNodeId()).toBe(null);
    });

    it("patches node attributes through the root api", () => {
        let surface = new HtmlSurface({
            documentHtml: '<main><section data-ym-node-id="hero" class="old">Hero</section></main>'
        });
        let adapter = new HtmlSurfaceTransportAdapter(surface);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[HTML_SURFACE_PATCH_NODE_ATTRIBUTES]({
            meta: {
                nodeId: "hero",
                patch: {
                    set: {
                        class: "new",
                        "data-component": "promo"
                    }
                }
            }
        })).toBe(true);
        expect(surface.getNodeDescriptorById("hero").attributes).toMatchObject({
            class: "new",
            "data-component": "promo",
            "data-ym-node-id": "hero"
        });
    });

    it("rejects non-canonical payload locations", () => {
        let surface = new HtmlSurface();
        let adapter = new HtmlSurfaceTransportAdapter(surface);
        let handlers = adapter.getTransportHandlers().accept;

        expect(handlers[HTML_SURFACE_SELECT_NODE]({
            payload: {
                nodeId: "hero"
            }
        })).toBe(false);
        expect(handlers[HTML_SURFACE_SELECT_NODE]({
            nodeId: "hero"
        })).toBe(false);
        expect(handlers[HTML_SURFACE_PATCH_NODE_ATTRIBUTES]({
            payload: {
                nodeId: "hero",
                patch: {
                    set: {
                        class: "bad"
                    }
                }
            }
        })).toBe(false);
        expect(surface.getSelectedNodeId()).toBe(null);
    });
});
