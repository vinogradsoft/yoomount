import {describe, expect, it, vi} from "vitest";
import ComponentRuntimePolicySupport from "../../src/components/ComponentRuntimePolicySupport.js";

function createComponent() {
    let sender = {
        sendMessage: vi.fn()
    };
    let stateAccept = false;
    let stateSubscribe = false;

    return {
        sender,
        addComponentChangeListener() {
        },
        addDocumentChangedListener() {
        },
        getSender() {
            return sender;
        },
        getName() {
            return "MenuBar";
        },
        getInstanceId() {
            return "MenuBar#7";
        },
        isDocumentInserted() {
            return true;
        },
        getStateAccept() {
            return stateAccept;
        },
        setStateAccept(state) {
            stateAccept = state === true;
        },
        getStateSubscribe() {
            return stateSubscribe;
        },
        setStateSubscribe(state) {
            stateSubscribe = state === true;
        }
    };
}

describe("ComponentRuntimePolicySupport", () => {

    it("publishes lifecycle-policy messages with canonical runtime target metadata", () => {
        let component = createComponent();
        let support = new ComponentRuntimePolicySupport(component, {
            includeSubscribe: true
        });

        support.componentVisible({
            getSource() {
                return component;
            }
        });

        expect(component.sender.sendMessage).toHaveBeenNthCalledWith(1, {
            head: "job",
            body: {
                name: "SET_PLUGIN_ACCEPTING_MESSAGES",
                family: "lifecycle-policy",
                room: "platform.lifecycle",
                meta: {
                    state: true,
                    target: {
                        pluginId: "MenuBar",
                        instanceId: "MenuBar#7"
                    }
                },
                priority: 1
            }
        });
        expect(component.sender.sendMessage).toHaveBeenNthCalledWith(2, {
            head: "job",
            body: {
                name: "SET_PLUGIN_SUBSCRIPTIONS_ENABLED",
                family: "lifecycle-policy",
                room: "platform.lifecycle",
                meta: {
                    state: true,
                    target: {
                        pluginId: "MenuBar",
                        instanceId: "MenuBar#7"
                    }
                },
                priority: 1
            }
        });
    });

});
