import {describe, expect, it, vi} from "vitest";
import PluginPlacementCommunicator from "../../src/components/PluginPlacementCommunicator.js";
import {INSTRUMENTS_TOGGLE_PLUGIN} from "../../src/bus/PlatformUiMessageNames.js";

describe("PluginPlacementCommunicator", () => {

    it("publishes area-specific platform-ui placement messages", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let communicator = new PluginPlacementCommunicator(sender);

        expect(communicator.communication("ignored", {
            target: {
                pluginId: "PeenTool",
                instanceId: "peenToolLeft"
            },
            placementArea: "instruments"
        })).toBe(true);

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: INSTRUMENTS_TOGGLE_PLUGIN,
                family: "platform-ui",
                room: "platform.ui.placement",
                semantic: "semantic",
                transient: false,
                meta: {
                    target: {
                        pluginId: "PeenTool",
                        instanceId: "peenToolLeft"
                    },
                    placementArea: "instruments"
                },
                priority: 1
            }
        });
    });

    it("rejects placement commands with unknown areas", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let communicator = new PluginPlacementCommunicator(sender);

        expect(communicator.communication("ignored", {
            target: {
                pluginId: "PeenTool",
                instanceId: null
            },
            placementArea: "unknown"
        })).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

    it("rejects placement commands with top-level runtime targets", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let communicator = new PluginPlacementCommunicator(sender);

        expect(() => communicator.communication("ignored", {
            pluginId: "PeenTool",
            instanceId: "peenToolLeft",
            placementArea: "instruments"
        })).toThrow("Plugin placement target identity must be declared in target");
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

});
