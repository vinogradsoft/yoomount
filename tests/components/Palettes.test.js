// @vitest-environment jsdom

import {describe, expect, it, vi} from "vitest";
import Palettes from "../../src/components/Palettes.js";
import Plugin from "../../src/components/Plugin.js";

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

});
