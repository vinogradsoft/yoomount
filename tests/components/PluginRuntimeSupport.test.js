import {describe, expect, it, vi} from "vitest";
import PluginRuntimeSupport from "../../src/components/PluginRuntimeSupport.js";

function createHostComponent() {
    let sender = {
        sendMessage: vi.fn()
    };

    return {
        getId() {
            return "plugin-host";
        },
        addPropertyChangeListener() {
        },
        addDocumentChangedListener() {
        },
        addComponentChangeListener() {
        },
        getSender() {
            return sender;
        },
        isDocumentInserted() {
            return true;
        },
        isVisible() {
            return true;
        },
        getStateAccept() {
            return false;
        },
        getStateSubscribe() {
            return false;
        }
    };
}

describe("PluginRuntimeSupport", () => {

    it("publishes plugin runtime policy messages using canonical target metadata", () => {
        let component = createHostComponent();
        let support = new PluginRuntimeSupport(component);
        let plugin = {
            getName() {
                return "plug.vis";
            },
            getInstanceId() {
                return "plug.vis#2";
            }
        };

        expect(support.sendBehaviorJob("SET_PLUGIN_ACCEPTING_MESSAGES", plugin, true)).toBe(true);
        expect(component.getSender().sendMessage).toHaveBeenCalledWith({
            head: "job",
            body: {
                name: "SET_PLUGIN_ACCEPTING_MESSAGES",
                family: "lifecycle-policy",
                room: "platform.lifecycle",
                meta: {
                    state: true,
                    target: {
                        pluginId: "plug.vis",
                        instanceId: "plug.vis#2"
                    }
                },
                priority: 1
            }
        });
    });

});
