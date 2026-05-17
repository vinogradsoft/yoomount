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
            pluginId: "PeenTool",
            instanceId: "peenToolLeft",
            placementArea: "instruments"
        })).toBe(true);

        expect(sender.sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: INSTRUMENTS_TOGGLE_PLUGIN,
                family: "platform-ui",
                room: "platform.ui.placement",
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
            pluginId: "PeenTool",
            placementArea: "unknown"
        })).toBe(false);
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

    it("rejects placement commands with inconsistent runtime targets", () => {
        let sender = {
            sendMessage: vi.fn()
        };
        let communicator = new PluginPlacementCommunicator(sender);

        expect(() => communicator.communication("ignored", {
            pluginId: "OtherTool",
            target: {
                pluginId: "PeenTool",
                instanceId: "peenToolLeft"
            },
            placementArea: "instruments"
        })).toThrow("Plugin placement target identity fields must agree");
        expect(sender.sendMessage).not.toHaveBeenCalled();
    });

});
