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
        }
    };
}

describe("PluginRuntimeSupport", () => {

    it("switches policy recipients even when both plugins have the same active state", () => {
        let component = createHostComponent();
        component.getRuntimeProfile = () => "always-active";
        let support = new PluginRuntimeSupport(component);
        let a = {getName: () => "A", getInstanceId: () => "a"};
        let b = {getName: () => "B", getInstanceId: () => "b"};
        support.handlePluginChanged(null, a);
        component.getSender().sendMessage.mockClear();

        support.handlePluginChanged(a, b);

        expect(component.getSender().sendMessage.mock.calls.map(([message]) => message.body.meta)).toEqual([
            {state: true, target: {pluginId: "B", instanceId: "b"}},
            {state: true, target: {pluginId: "B", instanceId: "b"}}
        ]);
    });

    it("disables a detached dom-bound plugin even while its container remains inserted", () => {
        let component = createHostComponent();
        let support = new PluginRuntimeSupport(component);
        let plugin = {getName: () => "A", getInstanceId: () => "a"};
        support.handlePluginChanged(null, plugin);
        component.getSender().sendMessage.mockClear();
        support.handlePluginChanged(plugin, null);
        expect(component.getSender().sendMessage.mock.calls.map(([message]) => message.body.meta.state)).toEqual([false, false]);
    });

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
