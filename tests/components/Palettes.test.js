// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Palettes from "../../src/components/Palettes.js";
import Plugin from "../../src/components/Plugin.js";
import Slot from "../../src/components/Slot.js";

describe("Palettes", () => {

    it("creates placeholder slots for deferred plugins and binds them after register complete", () => {
        let livePlugin = {
            getName() {
                return "LazyViewer";
            },
            getTitle() {
                return "Lazy Viewer";
            },
            getIcon() {
                return "<svg>live</svg>";
            },
            getHtml() {
                return "<div>Lazy Viewer</div>";
            }
        };
        let resolver = {
            resolve: vi.fn((pluginName, options = {}) => options.activateDeferred === true ? null : livePlugin),
            getPresentation: vi.fn(() => ({
                title: "Lazy Viewer",
                icon: "<svg>menu</svg>"
            }))
        };
        let palettes = new Palettes();
        palettes.bus = {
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

        palettes.togglePluginById("LazyViewer");

        let slot = palettes.getComponentOf("LazyViewer");
        expect(slot).toBeTruthy();
        expect(slot.getPlugin()).toBe(null);
        expect(slot.getLabel()).toBe("Lazy Viewer");
        expect(slot.getIcon()).toBe("<svg>menu</svg>");

        palettes.handlePluginRegistered("LazyViewer");

        expect(slot.getPlugin()).toBeInstanceOf(Plugin);
        expect(slot.getPlugin().getPlugin()).toBe(livePlugin);
        expect(slot.getPlugin().getRuntimeProfile()).toBe("panel-docked");
        expect(resolver.resolve).toHaveBeenNthCalledWith(1, "LazyViewer", {
            activateDeferred: true
        });
        expect(resolver.resolve).toHaveBeenNthCalledWith(2, "LazyViewer", {
            activateDeferred: false
        });
    });

    it("moves slots by id and preserves the selected slot", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");
        third.setId("slot-c");
        third.setPluginId("Gamma");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);
        palettes.setSelected(1);

        expect(palettes.moveSlotById("slot-a", "slot-c", "after")).toBe(true);
        expect(palettes.getSlots().map((slot) => slot.getId())).toEqual([
            "slot-b",
            "slot-c",
            "slot-a"
        ]);
        expect(palettes.getSelectedSlotId()).toBe("slot-b");
    });

    it("projects reordered slot DOM in panel-slots order", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();
        let third = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");
        third.setId("slot-c");
        third.setPluginId("Gamma");

        palettes.add(first);
        palettes.add(second);
        palettes.add(third);

        let root = palettes.getHtml().get();
        let slotsContainer = root.querySelector('[data-ym-role="panel-slots"]');
        let initialChildren = Array.from(slotsContainer.children).filter((element) => element.id.length > 0);

        expect(palettes.moveSlotById("slot-a", "slot-c", "before")).toBe(true);
        expect(slotsContainer.children[0]).toBe(initialChildren[1]);
        expect(slotsContainer.children[1]).toBe(initialChildren[0]);
        expect(slotsContainer.children[2]).toBe(initialChildren[2]);
    });

    it("binds dnd2 drag sources to slot roots", () => {
        let palettes = new Palettes();
        let first = new Slot();
        let second = new Slot();

        first.setId("slot-a");
        first.setPluginId("Alpha");
        second.setId("slot-b");
        second.setPluginId("Beta");

        palettes.add(first);
        palettes.add(second);

        let firstElement = first.getHtml().get();
        let secondElement = second.getHtml().get();

        expect(firstElement.getAttribute("draggable")).toBe("true");
        expect(secondElement.getAttribute("draggable")).toBe("true");
    });

});
