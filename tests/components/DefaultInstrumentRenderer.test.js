// @vitest-environment jsdom

import {describe, expect, it} from "vitest";
import DefaultInstrumentRenderer from "../../src/components/DefaultInstrumentRenderer.js";

describe("DefaultInstrumentRenderer", () => {

    it("uses plugin presentation resolver and falls back to plugin name icon", () => {
        let renderer = new DefaultInstrumentRenderer();
        let component = {
            bus: {
                getPluginReferenceResolver() {
                    return {
                        getPresentation() {
                            return {
                                icon: null
                            };
                        }
                    };
                }
            }
        };

        let html = renderer.getVisualizeHtml(component, 0, {
            id: "tool-a",
            name: "PlugVis"
        }, true);

        expect(html.get().getAttribute("id")).toBe("tool-a");
        expect(html.get().outerHTML).toContain("<div>P</div>");
    });

});
