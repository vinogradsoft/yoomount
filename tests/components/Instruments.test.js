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

});
