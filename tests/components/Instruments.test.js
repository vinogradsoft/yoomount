// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Instruments from "../../src/components/Instruments.js";

describe("Instruments", () => {

    it("activates deferred tool plugins and binds the live plugin after register complete", () => {
        let livePlugin = {
            getName() {
                return "LazyTool";
            },
            getHtml() {
                return "<div>Lazy Tool</div>";
            }
        };
        let resolver = {
            resolve: vi.fn((pluginName, options = {}) => options.activateDeferred === true ? null : livePlugin)
        };
        let instruments = new Instruments();
        instruments.bus = {
            getPluginReferenceResolver() {
                return resolver;
            },
            getSender() {
                return {
                    sendMessage() {
                        return true;
                    }
                };
            }
        };

        instruments.addItem({
            id: "tool-a",
            name: "LazyTool"
        });

        expect(instruments.modelHandler.currentContainer).toBeFalsy();

        instruments.handlePluginRegistered("LazyTool");

        expect(instruments.modelHandler.currentContainer).toBeTruthy();
        expect(instruments.modelHandler.currentContainer.getPlugin()).toBe(livePlugin);
        expect(instruments.modelHandler.currentContainer.getRuntimeProfile()).toBe("panel-docked");
        expect(resolver.resolve).toHaveBeenNthCalledWith(1, "LazyTool", {
            activateDeferred: true
        });
        expect(resolver.resolve).toHaveBeenNthCalledWith(2, "LazyTool", {
            activateDeferred: false
        });
    });

    it("moves items by id and preserves the selected item", () => {
        let instruments = new Instruments();

        instruments.addItem({
            id: "tool-a",
            name: "Alpha"
        });
        instruments.addItem({
            id: "tool-b",
            name: "Beta"
        });
        instruments.addItem({
            id: "tool-c",
            name: "Gamma"
        });
        instruments.setSelected(1);

        expect(instruments.moveItemById("tool-a", "tool-c", "before")).toBe(true);
        expect(instruments.getModel().items.map((item) => item.id)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
        expect(instruments.getSelected()).toBe(0);
    });

    it("projects model items into tool children with fallback icon markup", () => {
        let instruments = new Instruments();
        instruments.bus = {
            getPluginReferenceResolver() {
                return {
                    getPresentation() {
                        return {
                            icon: null,
                            title: "Plug Visual"
                        };
                    }
                };
            }
        };

        instruments.addItem({
            id: "tool-a",
            name: "PlugVis"
        });

        let tools = instruments.getTools();
        expect(tools).toHaveLength(1);
        expect(tools[0].getId()).toBe("tool-a");
        expect(tools[0].getActionCommand()).toBe("PlugVis");
        expect(tools[0].getLabel()).toBe("Plug Visual");
        expect(tools[0].getIcon()).toContain("<div>P</div>");
    });

    it("projects reordered tools into panel-slots DOM order", () => {
        let instruments = new Instruments();

        instruments.addItem({
            id: "tool-a",
            name: "Alpha"
        });
        instruments.addItem({
            id: "tool-b",
            name: "Beta"
        });
        instruments.addItem({
            id: "tool-c",
            name: "Gamma"
        });

        expect(instruments.moveItemById("tool-a", "tool-c", "before")).toBe(true);

        let root = instruments.getHtml().get();
        let slotsContainer = root.querySelector('[data-ym-role="panel-slots"]');
        expect(Array.from(slotsContainer.children).map((element) => element.id).filter(Boolean)).toEqual([
            "tool-b",
            "tool-a",
            "tool-c"
        ]);
    });

});
