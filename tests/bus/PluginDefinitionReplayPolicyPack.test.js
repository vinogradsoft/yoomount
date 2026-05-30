import {describe, expect, it} from "vitest";
import PLUGIN_DEFINITION_REPLAY_POLICY_PACK from "../../src/bus/PluginDefinitionReplayPolicyPack.js";
import PluginDefinitionRegistry from "../../src/bus/PluginDefinitionRegistry.js";
import {createRuntimePluginDefinitionDescriptor} from "../../src/bus/RuntimePluginDefinitionDescriptor.js";

function registerRuntimeDefinition(bus, participant) {
    bus.getPluginDefinitionRegistry().upsert(createRuntimePluginDefinitionDescriptor(participant));
}

function createPolicyBusStub() {
    let registry = new PluginDefinitionRegistry();
    return {
        getPluginDefinitionRegistry() {
            return registry;
        }
    };
}

function createRuntimeParticipant() {
    return {
        getName() {
            return "AuthorRuntimeProbe";
        },

        getInstanceId() {
            return "authorRuntimeProbe";
        },

        getRuntimeRoom() {
            return "workspace.authoring.probe";
        },

        getTransportMessageDescriptors() {
            return {
                accept: {
                    AUTHOR_RUN_COMMAND: {
                        family: "command",
                        semantic: "semantic",
                        recordable: true,
                        replayable: true
                    }
                },
                publish: {
                    AUTHOR_CONTEXT_FACT: {
                        family: "fact",
                        semantic: "semantic",
                        recordable: true,
                        replayable: true
                    },
                    AUTHOR_LOCAL_EVENT: {
                        family: "event",
                        semantic: "semantic",
                        recordable: true
                    }
                },
                subscribe: {
                    AUTHOR_OBSERVED_FACT: {
                        family: "fact",
                        recordable: true
                    }
                }
            };
        }
    };
}

describe("PluginDefinitionReplayPolicyPack", () => {

    it("opens recordable descriptor families for macro recorder", () => {
        let bus = createPolicyBusStub();
        registerRuntimeDefinition(bus, createRuntimeParticipant());

        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getRecorderPolicyConfig({
            bus: bus
        })).toEqual({
            allow: [
                "AUTHOR_RUN_COMMAND",
                "AUTHOR_CONTEXT_FACT",
                "AUTHOR_LOCAL_EVENT",
                "AUTHOR_OBSERVED_FACT"
            ],
            allowFamilies: [],
            allowRooms: [],
            excludeNames: [],
            excludeFamilies: [],
            excludeRooms: [],
            recordableFamilies: [
                "command",
                "fact",
                "event"
            ],
            recordableProfile: null
        });
    });

    it("keeps replay allowlist driven by replayable descriptors", () => {
        let bus = createPolicyBusStub();
        registerRuntimeDefinition(bus, createRuntimeParticipant());

        expect(PLUGIN_DEFINITION_REPLAY_POLICY_PACK.getReplayPolicyConfig({
            bus: bus
        })).toEqual({
            allow: [
                "AUTHOR_RUN_COMMAND",
                "AUTHOR_CONTEXT_FACT"
            ],
            allowFamilies: [],
            allowRooms: [],
            excludeNames: [],
            excludeFamilies: [],
            excludeRooms: [],
            recordableFamilies: [],
            recordableProfile: null
        });
    });

});
